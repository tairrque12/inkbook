import type { Metadata } from "next";
import { PortfolioUpload } from "./PortfolioUpload";
import { Wordmark } from "@/app/SiteChrome";

export const metadata: Metadata = {
  title: "Upload your portfolio — inkbook",
};

export default async function PortfolioPage({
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
          <p className="text-xs text-graphite mb-4">Step 4 of 6</p>
          <h1 className="font-display text-[60px] font-semibold leading-[0.92] text-ink mb-2">
            Add your portfolio.
          </h1>
          <p className="text-graphite text-[15px] mb-8 leading-relaxed">
            Upload up to 15 photos of your work. This is optional — you can add or update photos anytime.
          </p>

          <PortfolioUpload slug={slug} plan={plan} />
        </div>
      </div>
    </main>
  );
}
