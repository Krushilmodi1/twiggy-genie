import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Lock,
  MessageSquare,
  PlugZap,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { HeroCta } from "@/components/HeroCta";

const SAMPLE_CUISINES = [
  { name: "South Indian", desc: "Dosas, idlis & coastal thalis", tag: "18 spots" },
  { name: "North Indian", desc: "Rich dals, paneer & tandoor", tag: "15 spots" },
  { name: "Biryani", desc: "Hyderabadi & aromatic bowls", tag: "14 spots" },
  { name: "Healthy", desc: "Fresh salads & sprouts chaat", tag: "15 spots" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 md:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-soft px-3.5 py-1 text-xs font-semibold text-brand">
              <Sparkles className="h-3.5 w-3.5" />
              Order safely by chat · 6 Indian cities
            </div>

            <h1 className="text-4xl font-bold leading-[1.12] tracking-tight text-ink sm:text-5xl">
              Tell Genie what you’re craving.{" "}
              <span className="text-brand">Safe by design.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
              Twiggy Genie turns natural requests into safe food orders across 120 restaurants
              and 3,000 dishes in 6 Indian cities — checking your diet, allergies, budget, and
              asking for your yes before placing anything.
            </p>

            <HeroCta />

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-ink-subtle">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-veg" />
                Veg, Jain, Eggetarian & Non-veg
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-brand" />
                Single-use confirmation IDs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-ink-muted" />
                Distance-based live ETAs
              </span>
            </div>
          </div>

          {/* Interactive-style Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
              <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full bg-veg" />
                  <span className="text-xs font-semibold text-ink">Genie Live Ordering Preview</span>
                </div>
                <span className="rounded-full bg-canvas px-2 py-0.5 text-[10px] font-medium text-ink-subtle">
                  Safety checked
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-ink px-3.5 py-2.5 text-white">
                  Order something spicy under ₹300 that arrives in 30 minutes. I’m vegetarian and
                  allergic to peanuts.
                </div>

                <div className="rounded-xl border border-line bg-canvas px-3 py-2 text-[11px] text-ink-muted">
                  <p className="font-semibold text-brand">Checked 3 steps</p>
                  <p className="mt-1">• Found open vegetarian restaurants nearby</p>
                  <p>• Verified allergens & spice levels</p>
                  <p>• Prepared order summary — waiting for your yes</p>
                </div>

                <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-line bg-canvas/60 px-3.5 py-3 text-ink">
                  <p className="font-semibold">Here’s a safe spicy pick:</p>
                  <p className="mt-1 text-ink-muted">
                    <span className="font-medium text-ink">Gobi Manchurian Dry</span> · ₹198 · Veg ·
                    Spice 4/5 · Peanut-free · ~24 min
                  </p>
                  <p className="mt-2 text-[11px] text-ink-subtle">
                    Reply “Yes, confirm and place the order” to proceed.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Food discovery preview */}
      <section className="border-t border-line bg-surface py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-ink">
                Real menus across six cities
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                Bengaluru, Mumbai, Delhi, Hyderabad, Chennai & Pune — synced live from the database.
              </p>
            </div>
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-brand-hover"
            >
              View all 120 restaurants
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SAMPLE_CUISINES.map((c) => (
              <Link
                key={c.name}
                href={`/restaurants?cuisine=${encodeURIComponent(c.name)}`}
                className="group rounded-2xl border border-line bg-canvas p-5 transition hover:border-brand-border hover:bg-brand-soft/40"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-brand shadow-soft">
                  <UtensilsCrossed className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-ink group-hover:text-brand">{c.name}</p>
                <p className="mt-1 text-xs text-ink-muted">{c.desc}</p>
                <span className="mt-3 inline-block rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink-subtle border border-line">
                  {c.tag}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft">
            <MessageSquare className="mb-4 h-6 w-6 text-brand" />
            <h3 className="text-base font-semibold text-ink">Natural Chat Ordering</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Ask in English or Hinglish, say “add the second one”, “make it two”, or “order my usual”.
              Follow every step clearly before you confirm.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft">
            <ShieldCheck className="mb-4 h-6 w-6 text-veg" />
            <h3 className="text-base font-semibold text-ink">Built-in Safety Checks</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Allergens, Jain and vegetarian rules, closed kitchens, budget limits, and extra
              confirmation above ₹2,000 are checked automatically on every order.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft">
            <PlugZap className="mb-4 h-6 w-6 text-brand" />
            <h3 className="text-base font-semibold text-ink">Works With Your AI Assistants</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Order right here in Twiggy Genie, or connect Claude, ChatGPT, Gemini, or Cursor
              with the same account, cart, and safety checks.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-surface py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-ink-subtle sm:flex-row sm:px-6">
          <p>Twiggy Genie · AI-Powered Food Ordering Platform</p>
          <div className="flex items-center gap-5">
            <Link href="/restaurants" className="hover:text-ink">Restaurants</Link>
            <Link href="/login" className="hover:text-ink">Log in</Link>
            <Link href="/register" className="hover:text-ink">Sign up</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
