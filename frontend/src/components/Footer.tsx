import React from "react";
import Link from "next/link";
import { ChefHat, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white">
                <ChefHat className="h-5 w-5" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight text-ink">
                Twiggy <span className="text-brand">Genie</span>
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-muted">
              Safe AI-powered food ordering across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai,
              and Pune. Order through Genie in your browser or connect your favorite AI assistant
              over authenticated Remote MCP.
            </p>
            <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-veg">
              <ShieldCheck className="h-4 w-4" />
              Backend-verified diet, allergen, budget & confirmation guardrails
            </p>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink-subtle">Explore</p>
            <ul className="mt-3 space-y-2.5 text-sm text-ink-muted">
              <li>
                <Link href="/restaurants" className="transition hover:text-brand">
                  All 120 Kitchens
                </Link>
              </li>
              <li>
                <Link href="/restaurants?cuisine=South+Indian" className="transition hover:text-brand">
                  South Indian
                </Link>
              </li>
              <li>
                <Link href="/restaurants?cuisine=Biryani" className="transition hover:text-brand">
                  Biryani
                </Link>
              </li>
              <li>
                <Link href="/restaurants?cuisine=North+Indian" className="transition hover:text-brand">
                  North Indian
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink-subtle">Platform</p>
            <ul className="mt-3 space-y-2.5 text-sm text-ink-muted">
              <li>
                <Link href="/app" prefetch={false} className="transition hover:text-brand">
                  Genie Chat
                </Link>
              </li>
              <li>
                <Link href="/connect" className="transition hover:text-brand">
                  Connect AI (MCP)
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition hover:text-brand">
                  Log in
                </Link>
              </li>
              <li>
                <Link href="/register" className="transition hover:text-brand">
                  Create account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-line pt-6 text-xs text-ink-subtle sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Twiggy Genie · Simulated food-ordering sandbox (no real payments).</p>
          <p>6 Indian Cities · 120 Kitchens · 3,000 Dishes · 8 MCP Tools</p>
        </div>
      </div>
    </footer>
  );
}
