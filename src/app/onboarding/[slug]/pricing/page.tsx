import type { Metadata } from "next";
import { PricingForm } from "./PricingForm";
import { StepSeen } from "@/app/onboarding/StepSeen";
import { Wordmark } from "@/app/SiteChrome";

export const metadata: Metadata = {
  title: "Set your pricing — inkbook",
};

export default async function PricingPage({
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
          <StepSeen step={5} />
          <h1 className="font-display text-[60px] font-semibold leading-[0.92] text-ink mb-2">
            Set your pricing.
          </h1>
          <p className="text-graphite text-[15px] mb-8 leading-relaxed">
            Give clients a sense of what to expect. Add up to 4 tiers — this is optional and you can update it anytime.
          </p>

          <PricingForm slug={slug} plan={plan} />
        </div>
      </div>
    </main>
  );
}
