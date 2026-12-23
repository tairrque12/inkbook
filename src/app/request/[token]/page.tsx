import type { Metadata } from "next";
import { getAdminSupabase } from "@/lib/admin-supabase";
import { readRequestToken } from "@/lib/request-token";
import { loadRequestRoom } from "@/services/request-room";
import { Wordmark } from "@/app/SiteChrome";
import { RequestRoomView } from "./RequestRoomView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your tattoo request | inkbook",
  robots: { index: false, follow: false },
  // The URL is the key to this page; never leak it to sites linked from here.
  referrer: "no-referrer",
};

async function load(token: string) {
  const id = readRequestToken(token);
  return id ? loadRequestRoom(getAdminSupabase(), id) : null;
}

export default async function RequestPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let room = null;
  let failed = false;
  try {
    room = await load(token);
  } catch (err) {
    console.error("[request] page load failed:", err);
    failed = true;
  }

  return (
    <div className="min-h-screen">
      <header className="border-b-2 border-ink">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center px-4 sm:px-8">
          <Wordmark />
        </div>
      </header>
      {room ? (
        <RequestRoomView token={token} initialRoom={room} />
      ) : (
        <main className="mx-auto max-w-[1120px] px-4 py-16 sm:px-8">
          <h1 className="font-display text-7xl sm:text-8xl font-semibold leading-[0.9]">
            {failed ? "That didn't load" : "This link doesn't match a request"}
          </h1>
          <p className="mt-5 max-w-[52ch] text-lg text-graphite">
            {failed
              ? "The problem is on our side. Your request is safe, so try this page again in a minute."
              : "Check that you copied the whole link from your email. It's long, and some apps cut it off."}
          </p>
        </main>
      )}
    </div>
  );
}
