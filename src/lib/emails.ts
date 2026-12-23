import { Resend } from "resend";
import { escapeHtml, safeHttpsUrl } from "@/lib/escape-html";
import { formatOfferDate, formatOfferTime, type Offer } from "@/lib/offer";

export interface EmailContent {
  subject: string;
  html: string;
}

const INK = "#17131f";
const STENCIL = "#4527a0";

/** Header-safe one-line text for subjects. */
export function subjectText(value: string): string {
  return value.replace(/[\r\n<>]/g, "").trim().slice(0, 120);
}

function layout(input: {
  heading: string;
  paragraphs: string[];
  rows?: [string, string][];
  button?: { label: string; url: string };
  footnote?: string;
}): string {
  const rows = (input.rows ?? [])
    .filter(([, value]) => value)
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 16px 8px 0;color:#686273;vertical-align:top;white-space:nowrap;">${escapeHtml(label)}</td>` +
        `<td style="padding:8px 0;font-weight:600;">${escapeHtml(value)}</td></tr>`
    )
    .join("");
  const url = input.button ? safeHttpsUrl(input.button.url) ?? localUrl(input.button.url) : null;
  return `<div style="background:#f4f3f7;padding:32px 16px;">
<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55;color:${INK};max-width:520px;margin:0 auto;background:#ffffff;padding:32px;">
<p style="margin:0 0 24px;font-weight:700;color:${STENCIL};">inkbook</p>
<h1 style="font-size:24px;line-height:1.25;margin:0 0 16px;">${escapeHtml(input.heading)}</h1>
${input.paragraphs.filter(Boolean).map((p) => `<p style="margin:0 0 16px;white-space:pre-line;">${escapeHtml(p)}</p>`).join("\n")}
${rows ? `<table role="presentation" style="border-collapse:collapse;margin:8px 0 24px;font-size:15px;">${rows}</table>` : ""}
${
  url && input.button
    ? `<p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:${STENCIL};color:#ffffff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:6px;">${escapeHtml(input.button.label)}</a></p>`
    : ""
}
${input.footnote ? `<p style="margin:24px 0 0;font-size:13px;color:#686273;">${escapeHtml(input.footnote)}</p>` : ""}
</div></div>`;
}

/** Local development links are http; everything else must be https. */
function localUrl(value: string): string | null {
  return /^http:\/\/localhost(:\d+)?\//.test(value) ? value : null;
}

const KEEP_LINK =
  "This link is private to you. Keep this email: it's how you get back to your request.";

export function requestReceivedEmail(i: { artistName: string; roomUrl: string }): EmailContent {
  return {
    subject: `${subjectText(i.artistName)} has your tattoo request`,
    html: layout({
      heading: `${i.artistName} has your request`,
      paragraphs: [
        "When they've looked it over you'll get a price and a date to say yes or no to. Nothing is charged until then.",
        "Need to add something? Send it from your request page and it stays with the rest of the details.",
      ],
      button: { label: "Open your request", url: i.roomUrl },
      footnote: KEEP_LINK,
    }),
  };
}

export function offerEmail(i: { artistName: string; offer: Offer; roomUrl: string }): EmailContent {
  return {
    subject: `${subjectText(i.artistName)} sent you a price and a date`,
    html: layout({
      heading: `${i.artistName} wants to do your tattoo`,
      paragraphs: [i.offer.note],
      rows: [
        ["Price", i.offer.price],
        ["Date", `${formatOfferDate(i.offer.date)}, ${formatOfferTime(i.offer.time)}`],
        ["Session", `About ${i.offer.hours} ${i.offer.hours === 1 ? "hour" : "hours"}`],
        ["Deposit", i.offer.deposit || "None"],
      ],
      button: { label: "See the offer and reply", url: i.roomUrl },
      footnote: KEEP_LINK,
    }),
  };
}

export function declinedEmail(i: { artistName: string; roomUrl: string }): EmailContent {
  return {
    subject: `About your request to ${subjectText(i.artistName)}`,
    html: layout({
      heading: `${i.artistName} can't take this one`,
      paragraphs: [
        "It might be the style, the size or the timing. Any note they left is on your request page.",
        "Nothing was charged. Your details are still there if you want to copy them for another artist.",
      ],
      button: { label: "Open your request", url: i.roomUrl },
    }),
  };
}

export function bookedEmail(i: {
  artistName: string;
  offer: Offer | null;
  roomUrl: string;
}): EmailContent {
  return {
    subject: `You're booked with ${subjectText(i.artistName)}`,
    html: layout({
      heading: "You're booked",
      paragraphs: [
        i.offer
          ? "Your date is locked in. Your request page has the calendar file and how to prepare."
          : `${i.artistName} has confirmed your booking. Your request page has how to prepare.`,
      ],
      rows: i.offer
        ? [
            ["When", `${formatOfferDate(i.offer.date)}, ${formatOfferTime(i.offer.time)}`],
            ["Price", i.offer.price],
            ["Deposit", i.offer.deposit ? `${i.offer.deposit}, received` : ""],
          ]
        : [],
      button: { label: "Get ready for your appointment", url: i.roomUrl },
      footnote: KEEP_LINK,
    }),
  };
}

export function clientMessageEmail(i: {
  artistName: string;
  body: string;
  roomUrl: string;
}): EmailContent {
  return {
    subject: `${subjectText(i.artistName)} sent you a message`,
    html: layout({
      heading: `${i.artistName} says`,
      paragraphs: [i.body],
      button: { label: "Reply", url: i.roomUrl },
      footnote: "Reply from your request page. Replies to this email aren't read.",
    }),
  };
}

export function artistUpdateEmail(i: {
  customerName: string;
  kind: "accepted" | "booked" | "declined" | "deposit-sent" | "message";
  body?: string;
  inboxUrl: string;
}): EmailContent {
  const name = i.customerName;
  const copy = {
    accepted: [`${name} said yes`, "They have your deposit details. You'll hear when it's sent."],
    booked: [`${name} is booked`, "They accepted your offer, no deposit needed. The date is off your calendar."],
    declined: [`${name} passed on your offer`, "You can send a new price or date from your inbox."],
    "deposit-sent": [
      `${name} says the deposit is sent`,
      "Check that it arrived, then lock in the date from your inbox.",
    ],
    message: [`${name} sent a message`, i.body ?? ""],
  }[i.kind];
  return {
    subject: subjectText(copy[0]),
    html: layout({
      heading: copy[0],
      paragraphs: [copy[1]],
      button: { label: "Open your inbox", url: i.inboxUrl },
    }),
  };
}

/** Best effort: resolves false instead of throwing, so an email outage never undoes a saved change. */
export async function sendEmail(
  to: string | null | undefined,
  content: EmailContent,
  options: { replyTo?: string } = {}
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!to || !apiKey || apiKey.includes("placeholder")) return false;
  try {
    const result = await new Resend(apiKey).emails.send({
      from: "inkbook <noreply@ink-book.com>",
      to,
      ...content,
      ...(options.replyTo ? { replyTo: options.replyTo } : {}),
    });
    // Resend reports API failures in the result rather than by throwing.
    if (result?.error) {
      console.error("[inkbook] Email rejected:", result.error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[inkbook] Email failed:", err);
    return false;
  }
}
