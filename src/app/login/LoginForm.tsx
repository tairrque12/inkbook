"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { identifyPostHogUser } from "@/lib/posthog";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        return;
      }

      // Privacy-safe identify: opaque internal id only (no email/name/phone traits).
      if (typeof data.id === "string" && data.id.trim()) {
        identifyPostHogUser(data.id);
      }

      if (!data.onboarding_complete) {
        router.push(`/onboarding/${data.slug}/profile`);
      } else {
        router.push(`/dashboard/${data.slug}`);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div>
        <label className="field-label">
          Email
        </label>
        <input
          type="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </div>

      <div>
        <label className="field-label">
          Password
        </label>
        <input
          type="password"
          required
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
      </div>

      {error && <p className="text-alarm text-sm">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="btn btn-primary mt-2"
      >
        {loading ? "Signing in…" : "Sign in"}
      </button>

      <p className="text-graphite text-xs text-center">
        Don&apos;t have an account?{" "}
        <Link href="/signup" className="text-ink hover:opacity-70 transition-opacity">
          Create one free
        </Link>
      </p>
    </form>
  );
}
