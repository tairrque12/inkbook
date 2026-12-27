"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { CLAIM_KEY } from "@/lib/claim-name";
import { setPendingSignupPassword } from "@/lib/onboarding-store";
import {
  captureArtistSignupStarted,
  captureArtistSignupSubmitted,
  captureOnboardingStep,
} from "@/lib/posthog";
import { StepSeen } from "../onboarding/StepSeen";
import { PagePreview } from "../PagePreview";

function slugify(str: string) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 40);
}

type Field = "email" | "name" | "slug" | "password";

// Never read window.location during render: the www host caused React #418 mismatches.
const HOST = "ink-book.com";

export function SignupForm() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [slugChecking, setSlugChecking] = useState(false);
  const [loading, setLoading] = useState(false);
  const signupStarted = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // Zero-PII conversion: signup funnel started (no email/name/phone/password).
  useEffect(() => {
    if (signupStarted.current) return;
    signupStarted.current = true;
    captureArtistSignupStarted();
  }, []);

  // A name typed on the home page comes along.
  useEffect(() => {
    try {
      const claimed = sessionStorage.getItem(CLAIM_KEY);
      if (claimed) setName((current) => current || claimed);
      sessionStorage.removeItem(CLAIM_KEY);
    } catch {
      // No storage, nothing to bring along.
    }
  }, []);

  // Auto-derive slug from name until user edits it manually
  useEffect(() => {
    if (!slugTouched) setSlug(slugify(name));
  }, [name, slugTouched]);

  // Debounced slug availability check
  useEffect(() => {
    if (!slug) {
      setSlugAvailable(null);
      return;
    }
    let stale = false;
    setSlugChecking(true);
    setSlugAvailable(null);
    const timer = setTimeout(async () => {
      let free: boolean | null = null;
      try {
        const res = await fetch(`/api/auth/signup?slug=${encodeURIComponent(slug)}`);
        const data = await res.json();
        free = data.available ?? false;
      } catch {
        // Unknown: creating the account checks again.
      }
      if (stale) return;
      setSlugAvailable(free);
      setSlugChecking(false);
    }, 500);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [slug]);

  function problem(field: Field): string | undefined {
    if (field === "email") {
      if (!email.trim()) return "Please enter your email.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Please check your email address.";
    }
    if (field === "name" && !name.trim()) return "Please enter your artist or studio name.";
    if (field === "slug") {
      if (!slug) return "Please choose your link.";
      if (slugAvailable === false) return "That link is taken. Try another.";
    }
    if (field === "password" && password.length < 8) return "Use at least 8 characters.";
  }

  /** Shows what is wrong with these fields and moves to the first one. */
  function check(fields: Field[], moveFocus = true): boolean {
    const found = fields.map((f) => [f, problem(f)] as const);
    setErrors((prev) => ({ ...prev, ...Object.fromEntries(found) }));
    const first = found.find(([, error]) => error)?.[0];
    if (first && moveFocus) document.getElementById(`signup-${first}`)?.focus();
    return !first;
  }

  function goTo(next: 1 | 2) {
    setStep(next);
    window.scrollTo?.({ top: 0 });
    // After the new step is on the page.
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step === 1) {
      if (!check(["email", "name"])) return;
      captureOnboardingStep("completed", 1);
      goTo(2);
      return;
    }
    if (!check(["slug", "password"])) return;
    if (slugChecking) {
      setErrors({ slug: "Still checking that link. Try again in a second." });
      return;
    }
    setLoading(true);

    // Non-sensitive signup fields only — password stays in memory (never clear-text storage).
    // Account is created at the END of onboarding.
    sessionStorage.setItem("inkbook_signup", JSON.stringify({ name: name.trim(), slug, email: email.trim() }));
    setPendingSignupPassword(password);

    // Zero-PII conversion: form submitted (no email/name/phone/password props).
    captureOnboardingStep("completed", 2);
    captureArtistSignupSubmitted();

    router.push(`/onboarding/${slug}/profile`);
  }

  function field(key: Field, label: string, input: React.ReactNode, hint?: React.ReactNode) {
    return (
      <div>
        <label htmlFor={`signup-${key}`} className="mb-2 block text-lg font-bold">
          {label}
        </label>
        {input}
        {errors[key] ? (
          <p id={`signup-${key}-error`} role="alert" className="mt-2 inline-block bg-ink px-2.5 py-1 font-semibold text-white">
            {errors[key]}
          </p>
        ) : (
          hint
        )}
      </div>
    );
  }

  const common = (key: Field) => ({
    id: `signup-${key}`,
    "aria-invalid": Boolean(errors[key]),
    "aria-describedby": errors[key] ? `signup-${key}-error` : undefined,
    onBlur: () => {
      check([key], false);
    },
    className: "min-h-[56px] !text-lg",
  });
  const edit = (key: Field, set: (value: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(e.target.value);
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-20">
      <div>
        <StepSeen step={step} />
        <h1 ref={heading} tabIndex={-1} className="mb-4 font-display text-[clamp(4rem,10vw,7.4rem)] leading-[0.88] text-ink outline-none">
          {step === 1 ? "Claim your booking page" : "Lock in your link"}
        </h1>
        {step === 1 && (
          <p className="mb-7 text-lg font-semibold">Free to start · Takes ~60 seconds · No credit card required.</p>
        )}

        <form onSubmit={handleSubmit} noValidate className="flex max-w-[520px] flex-col gap-5">
          {step === 1 ? (
            <>
              {field(
                "email",
                "Email",
                <input {...common("email")} type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={edit("email", setEmail)} />
              )}
              {field(
                "name",
                "Artist or studio name",
                <input {...common("name")} type="text" autoComplete="organization" placeholder="Rosa Vega" value={name} onChange={edit("name", setName)} />
              )}
              <button type="submit" className="btn btn-primary min-h-[60px] text-lg">
                Continue
              </button>
            </>
          ) : (
            <>
              {field(
                "slug",
                "Your booking link",
                <div className="relative">
                  <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-graphite">
                    {HOST}/
                  </span>
                  <input
                    {...common("slug")}
                    type="text"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={slug}
                    onChange={edit("slug", (value) => {
                      setSlugTouched(true);
                      setSlug(value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                    })}
                    style={{ paddingLeft: "8.6rem" }}
                  />
                </div>,
                slug && (
                  <p aria-live="polite" className="mt-2 text-[15px] font-medium">
                    {slugChecking ? "Checking that link…" : slugAvailable ? `✓ ${HOST}/${slug} is available` : slugAvailable === false ? "That link is taken. Try another." : `${HOST}/${slug}`}
                  </p>
                )
              )}
              {field(
                "password",
                "Password",
                <input {...common("password")} type="password" autoComplete="new-password" placeholder="8+ characters" value={password} onChange={edit("password", setPassword)} />
              )}
              <div className="flex gap-3">
                <button type="button" onClick={() => goTo(1)} className="btn btn-line min-h-[60px]">
                  Back
                </button>
                <button type="submit" disabled={loading} className="btn btn-primary min-h-[60px] flex-1 text-lg">
                  {loading ? "One moment…" : "Continue"}
                </button>
              </div>
              <p className="text-[15px] text-graphite">
                Next: your style, photos, prices and open days. You can skip most of it and add it later.
              </p>
            </>
          )}
        </form>
      </div>

      <div className="max-w-[440px]">
        <PagePreview slug={slug || "yourname"} name={name.trim() || "Your name"} />
        <p className="mt-2 text-[15px] font-medium">What your clients will open.</p>
      </div>
    </div>
  );
}
