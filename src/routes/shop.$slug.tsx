import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { ShopPage } from "@/shop/ShopPage";
import { AnnualProductPage } from "@/shop/AnnualProductPage";
import { HolidaySaleBanner } from "@/shop/HolidaySaleChrome";

export const Route = createFileRoute("/shop/$slug")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { intake?: string; checkout?: string; tier?: string } => ({
    intake: typeof search.intake === "string" ? search.intake : undefined,
    checkout: typeof search.checkout === "string" ? search.checkout : undefined,
    tier: typeof search.tier === "string" ? search.tier : undefined,
  }),
  component: ShopProductSlugPage,
});

function ShopProductSlugPage() {
  const { slug } = Route.useParams();
  const { intake } = Route.useSearch();

  if (slug === "2027-annual-forecast") {
    return <AnnualProductPage mode="annual" initialIntakeId={intake ?? null} />;
  }

  if (slug === "holiday-bundle") {
    return <AnnualProductPage mode="bundle" initialIntakeId={intake ?? null} />;
  }

  // Default /shop/life-blueprint (and graceful fallback for any legacy slug)
  return (
    <div className="relative z-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        <HolidaySaleBanner compact />
        <Link
          to="/shop"
          search={intake ? { intake } : {}}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-dim hover:text-brand-gold transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to All Products</span>
        </Link>
      </div>
      <ShopPage initialIntakeId={intake ?? null} surveyUrl="/survey" />
    </div>
  );
}
