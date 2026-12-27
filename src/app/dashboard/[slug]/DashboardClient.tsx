"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { resetPostHogUser } from "@/lib/posthog";
import { AvailabilityEditor } from "./AvailabilityEditor";
import { PricingEditor } from "./PricingEditor";
import type { PortfolioItem } from "@/lib/mock-artists";
import { PortfolioEditor } from "./PortfolioEditor";
import { ProfileEditor, type ProfileFields } from "./ProfileEditor";
import { RequestInbox } from "../../inbox/RequestInbox";
import { Wordmark } from "../../SiteChrome";

type Tab = "requests" | "profile" | "portfolio" | "availability" | "pricing" | "account";

interface Props {
  slug: string;
  name: string;
  plan: string;
  initialPricing: PricingTier[];
  initialAvailableDates: string[];
  initialPortfolio: PortfolioItem[];
  initialProfile: ProfileFields;
}

interface PricingTier {
  label: string;
  price: string;
  deposit: string;
  hours: string;
  description: string;
}

export function DashboardClient({ slug, name, plan, initialPricing, initialAvailableDates, initialPortfolio, initialProfile }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("requests");
  const [dates, setDates] = useState(initialAvailableDates);
  const [pricing, setPricing] = useState(initialPricing);
  const [portfolio, setPortfolio] = useState(initialPortfolio);
  const [profile, setProfile] = useState(initialProfile);
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function handleLogout() {
    await fetch("/api/auth/dashboard-logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
    });
    resetPostHogUser();
    router.push("/login");
  }

  async function copyLink() {
    const url = `https://www.ink-book.com/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy your link", url);
    }
  }

  async function handleDeleteAccount() {
    if (!deleteConfirm) {
      setDeleteConfirm(true);
      return;
    }
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await fetch(`/api/artists/${slug}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        setDeleteError(data.error ?? "Something went wrong.");
        setDeleting(false);
        return;
      }
      router.push("/");
    } catch {
      setDeleteError("Network error. Please try again.");
      setDeleting(false);
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "requests", label: "Requests" },
    { id: "availability", label: "Availability" },
    { id: "portfolio", label: "Portfolio" },
    { id: "pricing", label: "Pricing" },
    { id: "profile", label: "Profile" },
    { id: "account", label: "Account" },
  ];

  return (
    <div className="min-h-screen">
      <header className="border-b-2 border-ink">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-4 sm:px-8">
          <Wordmark />
          <button type="button" onClick={handleLogout} className="btn px-3 text-graphite hover:text-ink">
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 pb-24 pt-8 sm:px-8 sm:pt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-[clamp(4.4rem,10vw,8rem)] leading-[0.92]">{profile.name || name}</h1>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copyLink} className="btn btn-line">
              {copied ? "Copied" : `Copy ink-book.com/${slug}`}
            </button>
            <Link href={`/${slug}`} target="_blank" className="btn btn-quiet">
              View my page
            </Link>
          </div>
        </div>

        {portfolio.length === 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 bg-sun px-4 py-3">
            <p className="font-semibold">Your page works, but it isn&apos;t in the artist directory or on Google yet. Add one photo and it will be.</p>
            <button type="button" onClick={() => setTab("portfolio")} className="btn bg-ink text-white">
              Add a photo
            </button>
          </div>
        )}

        <div role="group" aria-label="Dashboard sections" className="mt-7 flex gap-6 overflow-x-auto border-b border-line">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`relative min-h-12 shrink-0 text-[15px] font-semibold ${tab === t.id ? "text-ink" : "text-graphite hover:text-ink"}`}
            >
              {t.label}
              {tab === t.id && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-stencil" />}
            </button>
          ))}
        </div>

        <div className="pt-8">
        <div hidden={tab !== "requests"}>
          <RequestInbox
            slug={slug}
            pricing={pricing}
            openDates={dates}
            onDateClosed={(date) => setDates((prev) => prev.filter((d) => d !== date))}
          />
        </div>

        {tab === "profile" && <ProfileEditor slug={slug} initial={profile} onSaved={setProfile} />}

        {tab === "portfolio" && <PortfolioEditor slug={slug} initialItems={portfolio} onChange={setPortfolio} />}

        {tab === "availability" && <AvailabilityEditor slug={slug} initialDates={dates} onSaved={setDates} />}

        {tab === "pricing" && <PricingEditor slug={slug} initialTiers={pricing} onSaved={setPricing} />}

        {tab === "account" && (
          <div className="flex max-w-2xl flex-col gap-8">
            <div>
              <h2 className="text-ink text-xl font-semibold mb-1">Account settings</h2>
              <p className="text-graphite text-sm">Manage your inkbook account.</p>
            </div>

            <div className="rounded-md border border-line bg-sheet p-6 flex flex-col gap-4">
              <div>
                <p className="text-xs text-graphite mb-1">Plan</p>
                <p className="text-ink capitalize">{plan === "free" ? "Free" : plan}</p>
              </div>
              <div>
                <p className="text-xs text-graphite mb-1">Booking URL</p>
                <p className="text-ink">ink-book.com/{slug}</p>
              </div>
            </div>

            <div className="rounded-md border border-alarm/40 bg-sheet p-6 flex flex-col gap-4">
              <div>
                <p className="text-alarm text-xs mb-1">Danger zone</p>
                <p className="text-ink text-sm mb-1">Delete your account</p>
                <p className="text-graphite text-xs leading-relaxed">
                  This will permanently delete your profile, portfolio, and all associated data.
                  Your booking page will go offline immediately. This cannot be undone.
                </p>
              </div>

              {deleteError && <p className="text-alarm text-xs">{deleteError}</p>}

              {deleteConfirm ? (
                <div className="flex flex-col gap-3">
                  <p className="text-alarm text-sm">
                    Are you sure? This action is permanent and cannot be reversed.
                  </p>
                  <div className="flex gap-3">
                    <button
                      onClick={handleDeleteAccount}
                      disabled={deleting}
                      className="h-10 px-6 bg-alarm text-white text-xs hover:bg-alarm transition-colors disabled:opacity-40"
                    >
                      {deleting ? "Deleting…" : "Yes, delete my account"}
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(false)}
                      disabled={deleting}
                      className="h-10 px-6 border border-line text-graphite text-xs hover:text-ink transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={handleDeleteAccount}
                  className="self-start h-10 px-6 border border-alarm/40 text-alarm text-xs hover:border-alarm/40 hover:text-alarm transition-colors"
                >
                  Delete account
                </button>
              )}
            </div>
          </div>
        )}
        </div>
      </main>
    </div>
  );
}
