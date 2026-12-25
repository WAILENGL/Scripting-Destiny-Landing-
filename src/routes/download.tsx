import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, ArrowRight, Lock, UserCheck } from "lucide-react";
import logo from "@/assets/logo.png";
import { PAGES } from "@/seo/pages";

const API_BASE = "https://app.scriptingdestiny.com";

export const Route = createFileRoute("/download")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { intake?: string; type?: string; tier?: string; part?: string; token?: string } => ({
    intake: typeof search.intake === "string" ? search.intake : undefined,
    type: typeof search.type === "string" ? search.type : undefined,
    tier: typeof search.tier === "string" ? search.tier : undefined,
    part: typeof search.part === "string" ? search.part : undefined,
    token: typeof search.token === "string" ? search.token : undefined,
  }),
  head: () => ({
    meta: [{ title: PAGES["/download"].title }],
  }),
  component: DownloadReportPage,
});

function DownloadReportPage() {
  const { intake, type, tier, part, token } = Route.useSearch();
  const isValidIntake = Boolean(intake && /^[0-9a-f]{16,64}$/i.test(intake));
  const [linkStatus, setLinkStatus] = useState<"checking" | "ready" | "expired" | "invalid">("checking");

  const pdfUrl = isValidIntake
    ? (() => {
        const q = new URLSearchParams();
        if (type !== "free" && tier) q.set("tier", tier);
        if (type !== "free" && (part === "natal" || part === "annual")) q.set("part", part);
        if (token) q.set("token", token);
        const qs = q.toString();
        const path =
          type === "free"
            ? `${API_BASE}/api/orders/${encodeURIComponent(intake!)}/free.pdf`
            : `${API_BASE}/api/orders/${encodeURIComponent(intake!)}/report.pdf`;
        return qs ? `${path}?${qs}` : path;
      })()
    : null;

  useEffect(() => {
    if (!pdfUrl) return;
    let alive = true;
    fetch(pdfUrl, { method: "GET" })
      .then(async (res) => {
        if (!alive) return;
        if (res.ok) {
          setLinkStatus("ready");
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = objUrl;
          a.download = "Scripting-Destiny-BaZi-Report.pdf";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (res.status === 410 || data?.code === "link_expired") {
          setLinkStatus("expired");
        } else {
          setLinkStatus("invalid");
        }
      })
      .catch(() => {
        if (alive) setLinkStatus("ready");
      });
    return () => {
      alive = false;
    };
  }, [pdfUrl]);

  return (
    <main className="min-h-screen bg-bg-dark text-text-main flex flex-col items-center justify-center p-6 text-center">
      <div className="w-full max-w-md rounded-sm border border-border-main bg-bg-panel p-8 space-y-5 shadow-2xl">
        <Link to="/" className="inline-block">
          <img src={logo} alt="Scripting Destiny" className="h-8 w-auto mx-auto" />
        </Link>

        {!pdfUrl ? (
          <div className="space-y-3">
            <h1 className="font-display text-2xl font-normal text-text-main">
              Download Link Incomplete
            </h1>
            <p className="text-sm text-text-dim">
              Please open the full download link from your Scripting Destiny email, or sign in to
              your account portal.
            </p>
            <Link
              to="/account"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm"
            >
              Open My Account Portal
            </Link>
          </div>
        ) : linkStatus === "expired" || linkStatus === "invalid" ? (
          <div className="space-y-4">
            <div className="w-10 h-10 rounded-full bg-brand-gold/10 border border-brand-gold/30 flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5 text-brand-gold" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-normal text-text-main">
              {linkStatus === "expired" ? "Temporary Link Expired" : "Protected Report Link"}
            </h1>
            <p className="text-sm text-text-dim leading-relaxed">
              For your privacy, direct email download links expire after 7 days. Sign in or claim
              your free account below for unlimited lifetime downloads.
            </p>
            <Link
              to="/account"
              search={{ intake }}
              className="w-full min-h-[48px] px-5 rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm inline-flex items-center justify-center gap-2 hover:brightness-105 transition-all"
            >
              <UserCheck className="w-4 h-4" aria-hidden="true" />
              <span>Claim / Sign In for Unlimited Access</span>
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-normal text-text-main">
                Your BaZi Reading is Ready
              </h1>
              <p className="text-sm text-text-dim leading-relaxed">
                {linkStatus === "checking"
                  ? "Preparing your PDF download..."
                  : "Your PDF download should begin automatically. If it doesn't start within a few seconds, click the button below."}
              </p>
            </div>
            <a
              href={pdfUrl}
              className="w-full min-h-[48px] px-5 rounded-sm bg-brand-gold text-bg-dark font-semibold text-sm inline-flex items-center justify-center gap-2 hover:brightness-105 transition-all"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Your Reading (PDF)</span>
            </a>

            <div className="rounded-sm border border-brand-gold/30 bg-brand-gold/5 p-4 text-left space-y-2">
              <p className="text-xs font-semibold text-text-main">
                Save Unlimited Access + Returning-Member Discounts
              </p>
              <p className="text-xs text-text-dim leading-relaxed">
                Direct email links expire after 7 days for your privacy. Claim your free account in
                one click to keep lifetime PDF access and unlock member discounts.
              </p>
              <Link
                to="/account"
                search={{ intake }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-gold hover:underline"
              >
                <span>Claim Free Account →</span>
              </Link>
            </div>

            <div className="pt-2 border-t border-border-main/60">
              <Link
                to="/shop"
                search={{ intake }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-gold hover:underline"
              >
                <span>View upgrades &amp; 1-on-1 consultations</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
