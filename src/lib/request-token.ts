import { createHmac, timingSafeEqual } from "crypto";
import { getAuthSecret } from "./admin-auth";

/**
 * A client's private link to their request: `<consultation uuid>.<signature>`.
 * Stateless, so no account and no extra column. The key is derived with its own
 * label, so a room link can never double as an artist session.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sign(id: string): string {
  const key = createHmac("sha256", getAuthSecret()).update("inkbook:request-room:v1").digest();
  return createHmac("sha256", key).update(id.toLowerCase()).digest("base64url");
}

export function createRequestToken(consultationId: string): string {
  return `${consultationId}.${sign(consultationId)}`;
}

/** Returns the consultation id when the link is genuine, otherwise null. */
export function readRequestToken(token: string): string | null {
  const [id, sig, extra] = token.split(".");
  if (!id || !sig || extra !== undefined || !UUID.test(id)) return null;
  let expected: Buffer;
  try {
    expected = Buffer.from(sign(id));
  } catch {
    return null;
  }
  const given = Buffer.from(sig);
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}

export function requestPath(consultationId: string): string {
  return `/request/${createRequestToken(consultationId)}`;
}
