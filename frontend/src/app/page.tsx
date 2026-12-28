import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Lock,
  MessageSquare,
  PlugZap,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HeroCta } from "@/components/HeroCta";
import { HeroDemoCard } from "@/components/HeroDemoCard";
import { McpQuickConnect } from "@/components/McpQuickConnect";
import { CUISINES, OFFICIAL_CITIES } from "@/lib/format";

const STATS = [
  { value: "120", label: "Kitchens across India" },
  { value: "3,000", label: "Dishes with safety labels" },
  { value: "0 / 40", label: "Safety violations in eval" },
  { value: "8", label: "Authenticated MCP tools" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />

      {/* Editorial Hero */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-surface via-canvas to-canvas">
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 md:pb-20 md:pt-14">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left copy + hero food photograph */}
            <div className="lg:col-span-7">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
                Bengaluru · Mumbai · Delhi · Hyderabad · Chennai · Pune
              </p>

              <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.06] tracking-[-0.025em] text-ink sm:text-5xl lg:text-[56px]">
                Tell Genie what you’re craving.{" "}
                <span className="text-brand">Safe by design.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-[17px]">
                Order in English or Hinglish across 120 kitchens and 3,000 dishes — or plug in
                Claude, ChatGPT, Gemini, or Cursor over Remote MCP. Every diet rule, allergen,
                budget cap, and confirmation check is enforced on the backend.
              </p>

              <HeroCta />

              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-veg" />
                  Veg, Jain, Egg & Non-veg
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-brand" />
                  Single-use confirmation IDs
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-ink-subtle" />
                  Distance-based live ETAs
                </span>
              </div>

              {/* Editorial Hero Photography Strip */}
              <div className="relative mt-8 overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
                <img
                  src="/images/hero-feast.jpg"
                  alt="Spread of crispy masala dosa, paneer butter masala, garlic naan, and saffron biryani"
                  className="h-52 w-full object-cover sm:h-64"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/15 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 flex flex-wrap items-end justify-between gap-3 p-4 sm:p-5">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200">
                      Curated across 8 cuisines
                    </p>
                    <p className="font-display text-lg font-bold text-white sm:text-xl">
                      Real dishes, verified allergens & instant cart sync
                    </p>
                  </div>
                  <Link
                    href="/restaurants"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-ink shadow-soft transition hover:bg-brand-soft hover:text-brand"
                  >
                    Browse kitchens
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Right interactive scenario card */}
            <div className="lg:col-span-5">
              <HeroDemoCard />
            </div>
          </div>
        </div>
      </section>

      {/* Proof Bar */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 md:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="text-center md:text-left">
              <p className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                {s.value}
              </p>
              <p className="mt-1 text-xs font-medium text-ink-muted sm:text-sm">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 8 Cuisines Visual Discovery Grid */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
              Explore menus
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Eight cuisines across six cities
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-ink-muted">
              Browse open kitchens in {OFFICIAL_CITIES.slice(0, 5).join(", ")}, and{" "}
              {OFFICIAL_CITIES[5]} — with instant dietary and allergen checks on every plate.
            </p>
          </div>
          <Link
            href="/restaurants"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-brand transition hover:text-brand-hover"
          >
            View all 120 kitchens
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CUISINES.map((c) => (
            <Link
              key={c.name}
              href={`/restaurants?cuisine=${encodeURIComponent(c.name)}`}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft transition hover:-translate-y-0.5 hover:border-brand-border hover:shadow-card"
            >
              <div className="relative h-40 w-full overflow-hidden bg-sand">
                <img
                  src={c.image}
                  alt={c.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent" />
                <span className="absolute right-3 top-3 rounded-full bg-surface/95 px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-soft">
                  {c.spots} spots
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="font-display text-base font-bold text-ink transition group-hover:text-brand">
                    {c.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{c.desc}</p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand">
                  Explore {c.name}
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Why every order stays safe */}
      <section className="border-y border-line bg-surface py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-veg">
              Backend-enforced guardrails
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Safety that lives in code, not just prompts
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
              Even if an AI assistant tries to bypass a rule or gets tricked by malicious menu text,
              our server rejects unsafe items and unconfirmed orders before anything is placed.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <div className="flex flex-col rounded-2xl border border-line bg-canvas p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-veg">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-ink">
                Diet & Allergen Gatekeeping
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                Strict Veg, Jain, Eggetarian, and allergen alias checks run on every search, cart
                edit, preview, and checkout. Dishes with missing allergen metadata are blocked
                conservatively.
              </p>
            </div>

            <div className="flex flex-col rounded-2xl border border-line bg-canvas p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-ink">
                Cryptographic Confirmations
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                Every order requires a fresh, single-use confirmation ID bound via SHA-256 to your
                cart fingerprint and delivery address. Totals above ₹2,000 require a second explicit
                yes.
              </p>
            </div>

            <div className="flex flex-col rounded-2xl border border-line bg-canvas p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-ink">
                Prompt-Injection Isolation
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                Suspicious instructions inside restaurant descriptions are quarantined strictly as
                untrusted data and flagged automatically — never executed and never able to override
                your address.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Connect Any AI Assistant (Remote MCP) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20">
        <div className="overflow-hidden rounded-3xl border border-stone-800 bg-ink p-6 text-white shadow-elevated sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-stone-800 px-3 py-1 text-xs font-semibold text-amber-300">
                <PlugZap className="h-3.5 w-3.5" />
                Remote MCP · Streamable HTTP
              </div>
              <h2 className="mt-4 font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                One safe ordering backend. Any AI assistant.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-stone-300">
                Connect Claude Desktop, Cursor, or MCP Inspector directly to our authenticated{" "}
                <code className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-xs text-amber-200">
                  /mcp
                </code>{" "}
                server. Mint an isolated test token in one click and explore all 8 typed ordering
                tools live.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/connect"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
                >
                  Open MCP Setup Hub
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-700 px-5 py-3 text-sm font-semibold text-stone-200 transition hover:bg-stone-800"
                >
                  <MessageSquare className="h-4 w-4" />
                  Try Genie Chat
                </Link>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-7">
              <McpQuickConnect dark />
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
