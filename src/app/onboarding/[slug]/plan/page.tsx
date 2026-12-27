import { redirect } from "next/navigation";

/** There is one plan, so there is nothing to choose. Kept for old links. */
export default async function PlanPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/onboarding/${encodeURIComponent(slug)}/profile`);
}
