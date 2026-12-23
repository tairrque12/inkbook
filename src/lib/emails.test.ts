import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.fn();
vi.mock("resend", () => ({ Resend: class { emails = { send }; } }));

import { artistUpdateEmail, bookedEmail, clientMessageEmail, declinedEmail, offerEmail, requestReceivedEmail, sendEmail, subjectText } from "./emails";

const roomUrl = "https://www.ink-book.com/request/abc";
const offer = { price: "<b>$900</b>", deposit: "$100", date: "2027-01-12", time: "10:00", hours: 1, note: "<script>x</script>", paymentUrl: "https://secret-pay.test", sentAt: "x" };

describe("request emails", () => {
  it("escape everything people typed and link to the request", () => {
    const mails = [
      requestReceivedEmail({ artistName: "Mi\r\nguel", roomUrl }),
      offerEmail({ artistName: "Miguel", offer, roomUrl }),
      offerEmail({ artistName: "Miguel", offer: { ...offer, deposit: "", hours: 6 }, roomUrl }),
      declinedEmail({ artistName: "Miguel", roomUrl }),
      bookedEmail({ artistName: "Miguel", offer, roomUrl }),
      bookedEmail({ artistName: "Miguel", offer: { ...offer, deposit: "" }, roomUrl }),
      bookedEmail({ artistName: "Miguel", offer: null, roomUrl }),
      clientMessageEmail({ artistName: "Miguel", body: "<img src=x>", roomUrl }),
    ];
    for (const m of mails) {
      expect(m.subject).not.toMatch(/[\r\n<>]/);
      expect(m.html).toContain(`href="${roomUrl}"`);
      expect(m.html).not.toMatch(/<script>|<img src=x>|<b>\$900/);
    }
    expect(mails[1].html).toContain("Tuesday, January 12, 10am");
    expect(mails[1].html).toContain("About 1 hour<");
    // The payment link is only on the request page, after accepting.
    expect(mails[1].html).not.toContain("secret-pay");
    expect(mails[2].html).toContain("None");
  });

  it("tells the artist what happened", () => {
    for (const kind of ["accepted", "booked", "declined", "deposit-sent", "message"] as const) {
      const m = artistUpdateEmail({ customerName: "Jo", kind, inboxUrl: "http://localhost:3000/admin/miguel" });
      expect(m.subject).toContain("Jo");
      expect(m.html).toContain("http://localhost:3000/admin/miguel");
    }
    expect(artistUpdateEmail({ customerName: "Jo", kind: "message", body: "Hello", inboxUrl: "javascript:x" }).html).not.toContain("javascript:");
    expect(subjectText("a".repeat(200))).toHaveLength(120);
  });
});

describe("sendEmail", () => {
  const mail = { subject: "s", html: "h" };
  beforeEach(() => {
    send.mockReset();
    vi.stubEnv("RESEND_API_KEY", "re_live");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("reports whether the email really went out, and never throws", async () => {
    send.mockResolvedValue({ data: { id: "1" }, error: null });
    expect(await sendEmail("jo@example.test", mail, { replyTo: "m@example.test" })).toBe(true);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: "jo@example.test", replyTo: "m@example.test" }));
    send.mockResolvedValue({ data: null, error: { message: "bad domain" } });
    expect(await sendEmail("jo@example.test", mail)).toBe(false);
    send.mockRejectedValue(new Error("offline"));
    expect(await sendEmail("jo@example.test", mail)).toBe(false);
  });

  it("does nothing without a recipient or key", async () => {
    expect(await sendEmail(null, mail)).toBe(false);
    vi.stubEnv("RESEND_API_KEY", "re_placeholder");
    expect(await sendEmail("jo@example.test", mail)).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});
