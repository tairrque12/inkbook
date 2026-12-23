"use client";

import { Analytics } from "@vercel/analytics/next";

/** Page views, except private request rooms: their URL is the key to the room. */
export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => (new URL(event.url).pathname.startsWith("/request") ? null : event)}
    />
  );
}
