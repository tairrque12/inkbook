"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Consultation, ConsultationMessage } from "@/services/consultation-service";
import type { PricingTier } from "@/lib/mock-artists";
import { briefFacts } from "@/lib/brief";
import { readRequestNotes } from "@/lib/request-notes";
import { safeImageSrc } from "@/lib/safe-image-src";
import { quickReplies } from "@/lib/offer-draft";
import { formatOfferDate, formatOfferTime } from "@/lib/offer";
import { formatNextOpenDate } from "@/lib/piece-caption";
import { needsArtist, requestStage, type RequestStage } from "@/lib/request-stage";
import { BodySpotPreview } from "../BodyMap";
import { MessageThread } from "../MessageThread";
import { OfferComposer } from "./OfferComposer";

type Bucket = "you" | "them" | "booked" | "closed";

const BUCKETS: { id: Bucket; label: string; empty: string }[] = [
  { id: "you", label: "Needs you", empty: "Nothing waiting on you. Go tattoo." },
  { id: "them", label: "Waiting on client", empty: "No open offers right now." },
  { id: "booked", label: "Booked", empty: "Bookings land here once a deposit is confirmed." },
  { id: "closed", label: "Declined", empty: "Requests you turn down are kept here." },
];

const STAGE_LABEL: Record<RequestStage, string> = {
  new: "New request",
  approved: "Send an offer",
  offered: "Offer sent",
  deposit: "Accepted, deposit due",
  "deposit-sent": "Says deposit is sent",
  booked: "Booked",
  passed: "Passed on your offer",
  declined: "Declined",
};

function bucketOf(c: Consultation): Bucket {
  const stage = requestStage(c);
  if (stage === "booked") return "booked";
  if (stage === "declined") return "closed";
  return needsArtist(stage) ? "you" : "them";
}

function smsHref(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `sms:+${digits.length === 10 ? `1${digits}` : digits}`;
}

export function RequestInbox({
  slug,
  pricing,
  openDates,
  onDateClosed,
}: {
  slug: string;
  pricing: PricingTier[];
  openDates: string[];
  /** A booking just took this day off the calendar. */
  onDateClosed?: (date: string) => void;
}) {
  const [items, setItems] = useState<Consultation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [bucket, setBucket] = useState<Bucket>("you");
  const [openId, setOpenId] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/${slug}/consultations`);
      if (!res.ok) throw new Error();
      setItems((await res.json()).consultations ?? []);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(() => {
    const out: Record<Bucket, Consultation[]> = { you: [], them: [], booked: [], closed: [] };
    for (const c of items ?? []) out[bucketOf(c)].push(c);
    out.booked.sort((a, b) => (a.offer?.date ?? "").localeCompare(b.offer?.date ?? ""));
    return out;
  }, [items]);

  if (!items) {
    return failed ? (
      <div className="py-16">
        <p className="mb-4 text-lg">Your requests didn&apos;t load.</p>
        <button type="button" onClick={load} className="btn btn-line">
          Try again
        </button>
      </div>
    ) : (
      <p role="status" className="py-16 text-graphite">
        Loading your requests…
      </p>
    );
  }

  const list = groups[bucket];
  const open = items.find((c) => c.id === openId) ?? null;

  function show(id: string) {
    setOpenId(id);
    requestAnimationFrame(() => detailRef.current?.focus());
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-12">
      {failed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 bg-sun p-4 font-semibold text-ink lg:col-span-2">
          This list didn&apos;t refresh, so it may be out of date.
          <button type="button" onClick={load} className="btn btn-line">
            Refresh
          </button>
        </div>
      )}
      <div className={open ? "hidden lg:block" : ""}>
        <div role="group" aria-label="Filter requests" className="mb-4 grid grid-cols-2 gap-2">
          {BUCKETS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={bucket === id}
              onClick={() => {
                setBucket(id);
                setOpenId(null);
              }}
              className={`flex min-h-12 items-center justify-between gap-2 rounded-md border px-3 text-left text-sm font-semibold ${
                bucket === id ? "border-stencil bg-stencil text-white" : "border-line bg-sheet text-ink hover:border-stencil"
              }`}
            >
              {label}
              <span className="tabular-nums">{groups[id].length}</span>
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <p className="py-8 text-[15px] text-graphite">{BUCKETS.find((b) => b.id === bucket)?.empty}</p>
        ) : (
          <ul className="border-t border-line">
            {list.map((c) => (
              <li key={c.id} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => show(c.id)}
                  aria-current={openId === c.id ? "true" : undefined}
                  className={`block w-full px-3 py-3.5 text-left ${openId === c.id ? "bg-sheet" : "hover:bg-sheet"}`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-base font-semibold">{c.customerName}</span>
                    <span className="shrink-0 text-sm text-graphite">
                      {c.offer && bucket === "booked"
                        ? formatNextOpenDate(c.offer.date)
                        : new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-[15px] text-graphite">
                    {[briefFacts(c.brief).slice(0, 2).join(", ") || c.placement, c.tattooIdea].filter(Boolean).join(". ")}
                  </span>
                  <span
                    className={`mt-1 block text-sm font-semibold ${bucket === "you" ? "text-stencil" : bucket === "booked" ? "text-open" : "text-graphite"}`}
                  >
                    {STAGE_LABEL[requestStage(c)]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div ref={detailRef} tabIndex={-1} className={`outline-none ${open ? "" : "hidden lg:block"}`}>
        {open ? (
          <RequestDetail
            key={open.id}
            slug={slug}
            c={open}
            all={items}
            pricing={pricing}
            openDates={openDates}
            onBack={() => setOpenId(null)}
            onChanged={load}
            onDateClosed={onDateClosed}
          />
        ) : (
          list.length > 0 && <p className="py-16 text-graphite">Pick a request to see the brief.</p>
        )}
      </div>
    </div>
  );
}

function RequestDetail({
  slug,
  c,
  all,
  pricing,
  openDates,
  onBack,
  onChanged,
  onDateClosed,
}: {
  slug: string;
  c: Consultation;
  all: Consultation[];
  pricing: PricingTier[];
  openDates: string[];
  onBack: () => void;
  onChanged: () => Promise<void>;
  onDateClosed?: (date: string) => void;
}) {
  const base = `/api/admin/${slug}/consultations/${c.id}`;
  const stage = requestStage(c);
  const [messages, setMessages] = useState<ConsultationMessage[] | null>(null);
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [composing, setComposing] = useState(stage === "new" || stage === "approved" || stage === "passed");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);
  const [confirming, setConfirming] = useState<"decline" | "delete" | null>(null);
  const [copied, setCopied] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    fetch(`${base}/messages`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (stale) return;
        setMessages(d.messages ?? []);
        setRoomUrl(d.roomUrl ?? null);
      })
      .catch(() => !stale && setMessages([]));
    return () => {
      stale = true;
    };
  }, [base]);

  /** Returns an error message, or null when saved. */
  async function patch(body: unknown, done: string): Promise<string | null> {
    setBusy(true);
    setNotice(null);
    setConfirming(null);
    try {
      const res = await fetch(base, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; emailed?: boolean };
      if (!res.ok) return data.error ?? "That didn't save. Try again.";
      await onChanged();
      setNotice({
        text: data.emailed ? `${done} ${c.customerName} has been emailed.` : `${done} The email didn't go out, so send them the link below.`,
        bad: !data.emailed,
      });
      return null;
    } catch {
      return "You seem to be offline. Nothing was sent.";
    } finally {
      setBusy(false);
    }
  }

  async function run(body: unknown, done: string, after?: () => void) {
    const problem = await patch(body, done);
    if (problem) setNotice({ text: problem, bad: true });
    else after?.();
  }

  async function remove() {
    setBusy(true);
    const res = await fetch(base, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setNotice({ text: "Couldn't delete that. Try again.", bad: true });
    onBack();
    await onChanged();
  }

  async function sendMessage(body: string): Promise<string | null> {
    try {
      const res = await fetch(`${base}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return data.error ?? "That didn't send. Try again.";
      setMessages((prev) => [...(prev ?? []), data.message]);
      if (!data.emailed) {
        setNotice({ text: "Message saved, but the email didn't go out. Send them the link below.", bad: true });
      }
      return null;
    } catch {
      return "You seem to be offline. Nothing was sent.";
    }
  }

  const notes = readRequestNotes(c.message);
  const pinnedSrc = notes.pinned ? safeImageSrc(notes.pinned.imageUrl) : undefined;
  const facts = briefFacts(c.brief);
  const spot = c.brief?.zone ? { zone: c.brief.zone, view: c.brief.view ?? ("front" as const) } : null;
  const rows = [
    ["Where", spot ? facts[0] : c.placement],
    ["Details", facts.slice(spot ? 1 : 0).join(", ")],
    ["Session", c.budget],
    ["Date", c.preferredDate ? formatNextOpenDate(c.preferredDate) : "Flexible"],
  ] as const;

  return (
    <article>
      <button type="button" onClick={onBack} className="btn btn-quiet -ml-3 mb-2 lg:hidden">
        ← All requests
      </button>

      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="font-display text-6xl leading-[0.92] sm:text-8xl">{c.customerName}</h2>
          <p className="mt-2 text-[15px] font-semibold text-stencil">{STAGE_LABEL[stage]}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {c.customerPhone && (
            <a href={smsHref(c.customerPhone)} className="btn btn-line">
              Text
            </a>
          )}
          <a href={`mailto:${c.customerEmail}`} className="btn btn-line">
            Email
          </a>
        </div>
      </div>

      {notice && (
        <p
          role={notice.bad ? "alert" : "status"}
          className={`mt-4 rounded-md border bg-sheet p-3.5 text-[15px] ${notice.bad ? "border-alarm/40 text-alarm" : "border-open/40 text-open"}`}
        >
          {notice.text}
        </p>
      )}

      <section aria-label="Brief" className="mt-6 flex gap-6">
        {spot && <BodySpotPreview spot={spot} className="h-56 w-auto shrink-0" />}
        <div className="min-w-0 flex-1">
          <p className="whitespace-pre-wrap break-words text-lg leading-relaxed">{c.tattooIdea}</p>
          {notes.text && <p className="mt-2 whitespace-pre-wrap text-[15px] text-graphite">{notes.text}</p>}
          {notes.pinned && (
            <p className="mt-3 flex items-center gap-3 text-[15px]">
              {pinnedSrc && (
                // eslint-disable-next-line @next/next/no-img-element -- the artist's own portfolio photo
                <img src={pinnedSrc} alt="" className="h-14 w-14 rounded-md object-cover" />
              )}
              <span>
                Inspired by your piece <strong className="font-semibold">{notes.pinned.title}</strong>
              </span>
            </p>
          )}
          <dl className="mt-4">
            {rows.map(
              ([term, detail]) =>
                detail && (
                  <div key={term} className="flex justify-between gap-4 border-t border-line py-2 text-[15px]">
                    <dt className="text-graphite">{term}</dt>
                    <dd className="text-right font-semibold">{detail}</dd>
                  </div>
                )
            )}
          </dl>
        </div>
      </section>

      {c.referenceImageUrls.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {c.referenceImageUrls.map((src, i) => (
            <button key={src} type="button" onClick={() => setPhoto(src)} aria-label={`Open reference ${i + 1}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- storage URL */}
              <img src={src} alt={`Reference ${i + 1}`} className="aspect-square w-full rounded-md object-cover" />
            </button>
          ))}
        </div>
      )}

      {c.offer && !composing && (
        <section aria-label="Your offer" className="mt-7 rounded-md border border-line bg-sheet p-5">
          <p className="text-xl font-semibold">
            {formatOfferDate(c.offer.date)}, {formatOfferTime(c.offer.time)}
          </p>
          <p className="mt-1 text-[15px] text-graphite">
            {c.offer.price}, {c.offer.deposit ? `${c.offer.deposit} deposit` : "no deposit"}, about {c.offer.hours}{" "}
            {c.offer.hours === 1 ? "hour" : "hours"}
          </p>
          {c.offer.note && <p className="mt-3 whitespace-pre-wrap text-[15px]">{c.offer.note}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {(stage === "deposit" || stage === "deposit-sent") && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run({ action: "confirm-deposit" }, "Booked, and the day is off your calendar.", () =>
                    onDateClosed?.(c.offer!.date)
                  )
                }
                className="btn btn-primary"
              >
                {busy ? "Saving…" : "Deposit arrived, lock it in"}
              </button>
            )}
            {stage !== "booked" && stage !== "declined" && (
              <button type="button" onClick={() => setComposing(true)} className="btn btn-line">
                Change the offer
              </button>
            )}
          </div>
        </section>
      )}

      {composing && (
        <OfferComposer
          slug={slug}
          c={c}
          all={all}
          pricing={pricing}
          openDates={openDates}
          onCancel={c.offer && stage !== "passed" ? () => setComposing(false) : undefined}
          onSend={async (offer) => {
            const problem = await patch({ offer }, "Offer sent.");
            if (!problem) setComposing(false);
            return problem;
          }}
        />
      )}

      <section aria-label="Messages" className="mt-9">
        <h3 className="mb-3 text-xl font-semibold">Messages</h3>
        {messages === null ? (
          <p className="text-graphite">Loading messages…</p>
        ) : (
          <MessageThread
            messages={messages}
            me="artist"
            them={c.customerName.split(" ")[0] || "them"}
            onSend={sendMessage}
            quickReplies={messages.length === 0 && stage !== "booked" && stage !== "declined" ? quickReplies(c) : []}
          />
        )}
      </section>

      <div className="mt-9 flex flex-wrap items-center gap-2 border-t border-line pt-5">
        {roomUrl && (
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(roomUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              } catch {
                window.prompt("Copy this link", roomUrl);
              }
            }}
            className="btn btn-line"
          >
            {copied ? "Copied" : "Copy their private link"}
          </button>
        )}
        {stage !== "booked" && stage !== "declined" && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              confirming === "decline" ? run({ status: "declined" }, "Declined.") : setConfirming("decline")
            }
            className="btn btn-line"
          >
            {confirming === "decline" ? `Yes, turn ${c.customerName.split(" ")[0]} down` : "Decline"}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => (confirming === "delete" ? remove() : setConfirming("delete"))}
          className="btn px-3 text-alarm hover:underline"
        >
          {confirming === "delete" ? "Yes, delete it for good" : "Delete"}
        </button>
      </div>

      {photo && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          aria-label="Reference photo"
          onClose={() => setPhoto(null)}
          onClick={() => setPhoto(null)}
          className="m-auto max-h-[92dvh] max-w-[94vw] bg-transparent p-0 backdrop:bg-ink/85"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- storage URL */}
          <img src={photo} alt="Reference, full size" className="max-h-[84dvh] max-w-full rounded-md object-contain" />
          <button type="button" autoFocus onClick={() => setPhoto(null)} className="btn btn-line mt-2 w-full">
            Close
          </button>
        </dialog>
      )}
    </article>
  );
}
