"use client";

import { useState } from "react";
import { briefFacts, zoneLabel } from "@/lib/brief";
import { formatOfferDate, formatOfferTime } from "@/lib/offer";
import { formatNextOpenDate } from "@/lib/piece-caption";
import type { RequestStage } from "@/lib/request-stage";
import type { RequestRoom } from "@/services/request-room";
import { BodySpotPreview } from "@/app/BodyMap";
import { MessageThread } from "@/app/MessageThread";

const STEPS = ["Sent", "Offer", "Deposit", "Booked"] as const;

const STEP_AT: Record<RequestStage, number> = {
  new: 0,
  approved: 0,
  offered: 1,
  passed: 1,
  declined: 1,
  deposit: 2,
  "deposit-sent": 2,
  booked: 3,
};

function headline(stage: RequestStage, artist: string): { title: string; text: string } {
  switch (stage) {
    case "new":
      return { title: `${artist} has your request`, text: "Next you'll get a price and a date here, and by email." };
    case "approved":
      return { title: `${artist} is up for it`, text: "They're working out a price and a date. You'll see it here." };
    case "offered":
      return { title: `${artist} sent you an offer`, text: "Accept it, or ask a question first." };
    case "deposit":
      return { title: "You're in. Deposit next", text: `Your date is locked once ${artist} has the deposit.` };
    case "deposit-sent":
      return { title: "Waiting on the deposit", text: `${artist} will confirm it arrived, then the date is locked.` };
    case "booked":
      return { title: "You're booked", text: "The date is off the calendar and yours." };
    case "passed":
      return {
        title: "You passed on that offer",
        text: `Tell ${artist} what would work. They can send a new one here.`,
      };
    case "declined":
      return {
        title: `${artist} can't take this one`,
        text: "It happens: style, timing or a full book. Your brief is below if you want to send it to someone else.",
      };
  }
}

export function RequestRoomView({ token, initialRoom }: { token: string; initialRoom: RequestRoom }) {
  const [room, setRoom] = useState(initialRoom);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmPass, setConfirmPass] = useState(false);

  const { artist, offer, stage } = room;
  const { title, text } = headline(stage, artist.name);
  const facts = briefFacts(room.brief);
  const spot = room.brief?.zone ? { zone: room.brief.zone, view: room.brief.view ?? "front" } : null;
  const steps: readonly string[] = offer && !offer.deposit ? STEPS.filter((s) => s !== "Deposit") : STEPS;
  const at = steps.indexOf(STEPS[STEP_AT[stage]]);

  async function send(payload: Record<string, unknown>): Promise<string | null> {
    try {
      const res = await fetch(`/api/requests/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as { room?: RequestRoom; error?: string } | null;
      if (res.ok && data?.room) {
        setRoom(data.room);
        return null;
      }
      if (res.status === 409) {
        // The artist changed something: show it rather than leaving stale terms on screen.
        const fresh = await fetch(`/api/requests/${token}`).then((r) => (r.ok ? r.json() : null));
        if (fresh?.room) setRoom(fresh.room);
      }
      return data?.error ?? "That didn't save. Please try again.";
    } catch {
      return "You seem to be offline. Nothing was sent.";
    }
  }

  async function act(payload: Record<string, unknown> & { action: string }) {
    setBusy(payload.action);
    setError(null);
    setError(await send(payload));
    setBusy(null);
    setConfirmPass(false);
  }

  return (
    <div className={stage === "booked" ? "min-h-[calc(100vh-66px)] bg-sun" : ""}>
    <main className="mx-auto max-w-[1120px] px-4 pb-20 pt-8 sm:px-8 sm:pt-12">
      <div role="status">
        <h1 className="max-w-[16ch] font-display text-[clamp(4.2rem,11vw,9rem)] font-semibold leading-[0.92] text-ink [text-wrap:balance]">
          {title}
        </h1>
        <p className="mt-5 max-w-[52ch] text-lg text-graphite">{text}</p>
      </div>

      {stage !== "declined" && (
        <ol className="mt-8 flex max-w-[640px] gap-2" aria-label="Progress">
          {steps.map((step, i) => (
            <li key={step} className="flex-1" aria-current={i === at ? "step" : undefined}>
              <span className={`block h-1.5 rounded-sm ${i <= at ? "bg-stencil" : "bg-line"}`} />
              <span className={`mt-1.5 block text-sm ${i === at ? "font-semibold text-ink" : "text-graphite"}`}>
                {step}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-16">
        <div className="flex flex-col gap-10">
          {offer && stage !== "declined" && (
            <section
              aria-label="Offer"
              className="ticket bg-ink p-5 text-white sm:p-7"
            >
              <p className="font-display text-[clamp(3.6rem,8vw,6rem)] !leading-none text-sun">{formatOfferDate(offer.date)}</p>
              <p className="mt-3 text-[17px] text-white/75">
                {formatOfferTime(offer.time)}, about {offer.hours} {offer.hours === 1 ? "hour" : "hours"}
                {artist.location ? `, ${artist.location}` : ""}
              </p>
              <dl className="mt-5 border-t-2 border-dashed border-white/35">
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-white/75">Price</dt>
                  <dd className="text-right font-semibold">{offer.price}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-white/25 py-3">
                  <dt className="text-white/75">Deposit</dt>
                  <dd className="text-right font-semibold">
                    {offer.deposit ? `${offer.deposit}, comes off the price` : "None"}
                  </dd>
                </div>
              </dl>
              {offer.note && (
                <p className="whitespace-pre-wrap border-t border-white/25 pt-4 text-[16px] leading-relaxed">{offer.note}</p>
              )}

              {stage === "offered" && (
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => act({ action: "accept", offerSentAt: offer.sentAt })}
                    className="btn btn-primary flex-1"
                  >
                    {busy === "accept" ? "Accepting…" : "Accept this offer"}
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() =>
                      confirmPass ? act({ action: "decline", offerSentAt: offer.sentAt }) : setConfirmPass(true)
                    }
                    className="btn btn-line"
                  >
                    {busy === "decline" ? "Sending…" : confirmPass ? "Yes, pass on it" : "Pass"}
                  </button>
                </div>
              )}

              {(stage === "deposit" || stage === "deposit-sent") && (
                <div className="mt-5 border-t border-white/25 pt-5">
                  {offer.paymentUrl ? (
                    <>
                      <a href={offer.paymentUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full">
                        Pay the {offer.deposit} deposit
                      </a>
                      <p className="mt-2 text-sm text-white/75">
                        Opens {artist.name}&apos;s own payment page at {new URL(offer.paymentUrl).hostname}. inkbook
                        doesn&apos;t handle the money.
                      </p>
                    </>
                  ) : (
                    <p className="text-[16px]">
                      {artist.name} will tell you how to send the {offer.deposit} deposit in the messages here.
                    </p>
                  )}
                  {stage === "deposit" ? (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => act({ action: "deposit_sent" })}
                      className="btn btn-line mt-3 w-full"
                    >
                      {busy === "deposit_sent" ? "Letting them know…" : "I've sent the deposit"}
                    </button>
                  ) : (
                    <p className="mt-3 text-[15px] font-semibold text-sun">You told {artist.name} it&apos;s sent.</p>
                  )}
                </div>
              )}

              {stage === "booked" && (
                <a href={`/api/requests/${token}/calendar`} className="btn btn-primary mt-5 w-full">
                  Add to my calendar
                </a>
              )}
            </section>
          )}

          {error && (
            <p role="alert" className="rounded-md border border-alarm/40 bg-sheet p-4 text-alarm">
              {error}
            </p>
          )}

          {stage !== "declined" && (
            <section aria-labelledby="messages">
              <h2 id="messages" className="mb-3 text-xl font-semibold">
                Messages
              </h2>
              {room.messages.length === 0 && (
                <p className="mb-3 text-[15px] text-graphite">
                  Anything to add? {artist.name} sees it next to your brief.
                </p>
              )}
              <MessageThread
                messages={room.messages}
                me="client"
                them={artist.name}
                onSend={(body) => send({ action: "message", body })}
              />
            </section>
          )}

          {stage === "booked" && <Prep artistName={artist.name} />}
        </div>

        <section aria-labelledby="brief" className={offer ? "" : "order-first lg:order-none"}>
          <h2 id="brief" className="text-xl font-semibold">
            Your brief
          </h2>
          <div className="mt-4 flex gap-5">
            {spot && <BodySpotPreview spot={spot} className="h-44 w-auto shrink-0" />}
            <div className="min-w-0">
              <p className="whitespace-pre-wrap break-words text-[17px] leading-relaxed">{room.idea}</p>
            </div>
          </div>
          <dl className="mt-5">
            {(
              [
                ["Where", spot ? zoneLabel(spot.zone, spot.view) : room.placement],
                ["Details", facts.slice(spot ? 1 : 0).join(", ")],
                ["Session", room.budget],
                ["Date you asked for", room.preferredDate ? formatNextOpenDate(room.preferredDate) : "Flexible"],
              ] as const
            ).map(
              ([term, detail]) =>
                detail && (
                  <div key={term} className="flex justify-between gap-4 border-t border-line py-2.5 text-[15px]">
                    <dt className="text-graphite">{term}</dt>
                    <dd className="text-right font-semibold">{detail}</dd>
                  </div>
                )
            )}
          </dl>
          {room.references.length > 0 && (
            <ul className="mt-4 grid grid-cols-3 gap-2">
              {room.references.map((url, i) => (
                <li key={url}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- uploaded to storage at request time */}
                  <img src={url} alt={`Reference ${i + 1}`} className="aspect-square w-full rounded-md object-cover" />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
    </div>
  );
}

function Prep({ artistName }: { artistName: string }) {
  const list = "mt-2 list-disc space-y-1.5 pl-5 text-[16px] leading-relaxed text-ink marker:text-stencil";
  return (
    <section aria-labelledby="prep">
      <h2 id="prep" className="text-xl font-semibold">
        Before and after
      </h2>
      <p className="mt-1 text-[15px] text-graphite">General advice. If {artistName} tells you something different, go with that.</p>
      <h3 className="mt-5 font-semibold">Before</h3>
      <ul className={list}>
        <li>Sleep well, eat a proper meal and drink water.</li>
        <li>No alcohol the day before or the day of.</li>
        <li>Wear something loose that leaves the spot easy to reach.</li>
        <li>Keep the area out of the sun. Don&apos;t come in with sunburn or broken skin.</li>
        <li>Bring government ID.</li>
        <li>Message {artistName} now about any medication, allergy, pregnancy or skin condition.</li>
      </ul>
      <h3 className="mt-5 font-semibold">After</h3>
      <ul className={list}>
        <li>Leave the bandage on for as long as {artistName} says.</li>
        <li>Wash gently with clean hands and unscented soap, then pat dry.</li>
        <li>No pools, baths, sun or picking while it heals.</li>
        <li>Spreading redness, heat, pus or a fever needs a doctor, not a DM.</li>
      </ul>
    </section>
  );
}
