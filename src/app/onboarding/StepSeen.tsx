"use client";

import { useEffect } from "react";
import { captureOnboardingStep, type OnboardingStepNumber } from "@/lib/posthog";

/** Tells the sign-up funnel which step is on screen. */
export function StepSeen({ step }: { step: OnboardingStepNumber }) {
  useEffect(() => captureOnboardingStep("viewed", step), [step]);
  return <p className="mb-4 text-sm font-medium text-graphite">Step {step} of 6</p>;
}
