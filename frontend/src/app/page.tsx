import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HeroCta } from "@/components/HeroCta";
import { HeroDemoCard } from "@/components/HeroDemoCard";
import { CUISINES, OFFICIAL_CITIES } from "@/lib/format";

const STATS = [
  { value: "120", label: "Kitchens across 6 cities" },
  { value: "3,000", label: "Dishes with allergy labels" },
  { value: "100%", label: "Diet & budget checked" },
  { value: "2-Step", label: "Confirm on orders over ₹2,000" },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Just ask naturally",
    desc: "Type in English or Hinglish, or tap the mic — like “spicy veg under ₹300 in 30 minutes” or “order my usual.”",
    icon: MessageSquare,
  },
  {
    step: "02",
    title: "Every preference checked",
    desc: "Genie skips closed kitchens, checks Veg, Jain, Egg, and allergy rules, and keeps meals inside your budget.",
    icon: ShieldCheck,
  },
  {
    step: "03",
    title: "Preview & say yes",
    desc: "Review your full bill, GST, delivery fee, and ETA first. Nothing is ever ordered without your clear yes.",
    icon: ThumbsUp,
  },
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
                Order in English or Hinglish across 120 kitchens and 3,000 dishes. Genie checks
                your diet, allergies, and budget automatically — and never places an order without
                your yes.
              </p>

              <HeroCta />

              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-veg" />
                  Veg, Jain, Egg & Non-veg
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-brand" />
                  Never orders without your yes
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-ink-subtle" />
                  Live delivery estimates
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
                      Freshly curated across 8 cuisines
                    </p>
                    <p className="font-display text-lg font-bold text-white sm:text-xl">
                      Real menus, clear allergy info & effortless checkout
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
              {OFFICIAL_CITIES[5]} — with instant dietary and allergy checks on every plate.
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

      {/* How It Works — 3 Simple Steps */}
      <section id="how-it-works" className="border-y border-line bg-surface py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-veg">
              How it works
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              From craving to doorstep in three easy steps
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
              Built for busy days, strict diets, and zero guesswork — whether you prefer chatting,
              using your voice, or browsing menus yourself.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="flex flex-col rounded-2xl border border-line bg-canvas p-6"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-display text-2xl font-extrabold text-line-strong">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-ink">{item.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why Diners Trust Twiggy Genie */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20">
        <div className="mb-8 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
            Built for peace of mind
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Every meal double-checked for you
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-veg">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-ink">
              Allergy & Diet Protection
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Vegetarian, Jain, Eggetarian, and 7+ allergies are checked automatically on every dish.
              If ingredient details are missing, Genie plays it safe and skips the item.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Lock className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-ink">
              No Surprise Charges
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Always see the full bill, taxes, delivery fee, and arrival estimate before saying yes.
              Any edit resets approval, and orders over ₹2,000 ask you to confirm twice.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-ink">
              Live Kitchen Updates
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Watch your order move from kitchen acceptance to preparation and delivery right inside
              chat — and cancel anytime before the kitchen starts cooking.
            </p>
          </div>
        </div>
      </section>

      {/* Final Warm Consumer CTA Banner */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:pb-20">
        <div className="relative overflow-hidden rounded-3xl bg-ink p-8 text-white shadow-elevated sm:p-12">
          <img
            src="/images/biryani.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/60" />

          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-200 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Ready in under 30 seconds
            </div>
            <h2 className="mt-4 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Hungry right now? Just tell Genie.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-stone-200 sm:text-base">
              Save your diet, allergies, and favorite address once. From quick solo lunches to
              team biryani orders, Genie remembers what you love and keeps every bite safe.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3.5 text-sm font-semibold text-white shadow-soft transition hover:bg-brand-hover"
              >
                Create your free account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/restaurants"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                Browse 120 kitchens
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
