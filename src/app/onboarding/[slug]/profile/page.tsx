import type { Metadata } from "next";
import { ProfileForm } from "./ProfileForm";
import { StepSeen } from "@/app/onboarding/StepSeen";
import { Wordmark } from "@/app/SiteChrome";

export const metadata: Metadata = {
  title: "Set up your profile — inkbook",
};

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ plan?: string }>;
}) {
  const { slug } = await params;
  const { plan = "free" } = await searchParams;

  return (
    <main className="bg-paper min-h-screen flex flex-col">
      <nav className="flex h-16 items-center border-b border-line px-4 sm:px-8">
        <Wordmark />
      </nav>

      <div className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-lg">
          <StepSeen step={3} />
          <h1 className="font-display text-[60px] font-semibold leading-[0.92] text-ink mb-2">
            Set up your profile.
          </h1>
          <p className="text-graphite text-[15px] mb-8 leading-relaxed">
            This is what clients see when they visit your booking page.
          </p>

          <ProfileForm slug={slug} plan={plan} />
        </div>
      </div>
    </main>
  );
}
