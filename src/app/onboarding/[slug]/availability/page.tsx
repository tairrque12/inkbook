import type { Metadata } from "next";
import { AvailabilityPicker } from "./AvailabilityPicker";
import { StepSeen } from "@/app/onboarding/StepSeen";
import { Wordmark } from "@/app/SiteChrome";

export const metadata: Metadata = {
  title: "Set your availability — inkbook",
};

export default async function AvailabilityPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <main className="bg-paper min-h-screen flex flex-col">
      <nav className="flex h-16 items-center border-b border-line px-4 sm:px-8">
        <Wordmark />
      </nav>

      <div className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-lg">
          <StepSeen step={6} />
          <h1 className="font-display text-[60px] font-semibold leading-[0.92] text-ink mb-2">
            Set your availability.
          </h1>
          <p className="text-graphite text-[15px] mb-8 leading-relaxed">
            Click dates to mark when you&apos;re open for bookings. Clients will see these highlighted on your profile. You can update this anytime.
          </p>

          <AvailabilityPicker slug={slug} />
        </div>
      </div>
    </main>
  );
}
