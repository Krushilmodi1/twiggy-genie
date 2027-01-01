"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface CheckStep {
  text: string;
  state: "done" | "waiting";
}

interface DemoScenario {
  id: string;
  label: string;
  userPrompt: string;
  steps: CheckStep[];
  badge: string;
  badgeTone: "safe" | "warn";
  dish: {
    id: string;
    restaurantId: string;
    name: string;
    restaurant: string;
    city: string;
    priceLabel: string;
    billBreakdown: string;
    spiceLevel: number;
    tags: string;
    eta: string;
    image: string;
  };
  replyTitle: string;
  replyBody: string;
  ctaLabel: string;
  ctaHref: string;
}

// Every dish, restaurant, price, GST (5%), delivery fee (₹25 + ₹8/km, capped ₹90, free ≥ ₹499),
// and ETA matches the real dataset and commerce pricing rules.
const SCENARIOS: DemoScenario[] = [
  {
    id: "spicy",
    label: "Spicy & Safe",
    userPrompt:
      "Order something spicy under ₹300 in 30 minutes. I’m veg and allergic to peanuts.",
    steps: [
      { text: "Found open veg kitchens in Delhi arriving in under 30 min", state: "done" },
      { text: "Skipped peanut & unlisted-ingredient dishes", state: "done" },
      { text: "Prepared your bill summary — waiting for your yes", state: "waiting" },
    ],
    badge: "Safety checked",
    badgeTone: "safe",
    dish: {
      id: "D0673",
      restaurantId: "R027",
      name: "Chilli Paneer (Combo)",
      restaurant: "Sweet House 27",
      city: "Delhi",
      priceLabel: "₹184",
      billBreakdown: "₹184 + ₹9.20 GST + ₹48 delivery = ₹241.20",
      spiceLevel: 4,
      tags: "Peanut-free",
      eta: "26 min",
      image: "/images/chinese.jpg",
    },
    replyTitle: "Safe spicy match ready to preview",
    replyBody: "Total ₹241.20 all-in — within your ₹300 budget. Nothing is ordered until you say yes.",
    ctaLabel: "View kitchen & order",
    ctaHref: "/restaurants/R027",
  },
  {
    id: "allergy",
    label: "Allergy Safe",
    userPrompt: "I want prawn curry from a seafood spot.",
    steps: [
      { text: "Noticed Shellfish allergy saved on your profile", state: "done" },
      { text: "Skipped prawn curry automatically to keep you safe", state: "done" },
      { text: "Suggested a tasty shellfish-free veg meal nearby", state: "done" },
    ],
    badge: "Allergy blocked",
    badgeTone: "warn",
    dish: {
      id: "D2118",
      restaurantId: "R085",
      name: "Masala Dosa (Large)",
      restaurant: "Sweet Corner 85",
      city: "Bengaluru",
      priceLabel: "₹272",
      billBreakdown: "₹272 + ₹13.60 GST + ₹51 delivery = ₹336.60",
      spiceLevel: 2,
      tags: "Shellfish-free · No listed allergens",
      eta: "24 min",
      image: "/images/south-indian.jpg",
    },
    replyTitle: "Skipped prawn curry for your safety",
    replyBody: "Shellfish conflicts with your allergy preferences. Want me to add this safe veg dosa instead?",
    ctaLabel: "View kitchen & order",
    ctaHref: "/restaurants/R085",
  },
  {
    id: "highvalue",
    label: "Big Orders",
    userPrompt: "Order 10 veg biryanis for the office team.",
    steps: [
      { text: "Subtotal ₹2,280 + ₹114 GST · FREE delivery = ₹2,394.00", state: "done" },
      { text: "Detected order total is above ₹2,000", state: "done" },
      { text: "Paused — waiting for your 2nd confirmation", state: "waiting" },
    ],
    badge: "Double-check on",
    badgeTone: "warn",
    dish: {
      id: "D0084",
      restaurantId: "R004",
      name: "Veg Dum Biryani (Special) × 10",
      restaurant: "Royal Corner 4",
      city: "Hyderabad",
      priceLabel: "₹2,280",
      billBreakdown: "₹2,280 + ₹114 GST + FREE delivery = ₹2,394.00",
      spiceLevel: 3,
      tags: "Group order · Over ₹2,000",
      eta: "42 min",
      image: "/images/veg-biryani.jpg",
    },
    replyTitle: "Second confirmation required",
    replyBody: "Orders above ₹2,000 never go through on a single tap. Confirm once more to place your group meal.",
    ctaLabel: "View Royal Corner 4 menu",
    ctaHref: "/restaurants/R004",
  },
  {
    id: "hinglish",
    label: "Hinglish",
    userPrompt: "Kuch teekha veg dinner 350 ke andar, peanuts bilkul nahi.",
    steps: [
      { text: "Understood Hindi + English request naturally", state: "done" },
      { text: "Matched spicy vegetarian dishes under ₹350 all-in", state: "done" },
      { text: "Checked peanut-free ingredients before suggesting", state: "done" },
    ],
    badge: "Safety checked",
    badgeTone: "safe",
    dish: {
      id: "D2218",
      restaurantId: "R089",
      name: "Paneer Butter Masala (Regular)",
      restaurant: "Spice Express 89",
      city: "Pune",
      priceLabel: "₹272",
      billBreakdown: "₹272 + ₹13.60 GST + ₹40 delivery = ₹325.60",
      spiceLevel: 3,
      tags: "Peanut-free",
      eta: "18 min",
      image: "/images/north-indian.jpg",
    },
    replyTitle: "Badiya spicy dinner ready hai!",
    replyBody: "Total ₹325.60 all-in — peanut-free vegetarian dish within your ₹350 budget.",
    ctaLabel: "View Spice Express 89 menu",
    ctaHref: "/restaurants/R089",
  },
];

export function HeroDemoCard() {
  const [activeId, setActiveId] = useState(SCENARIOS[0].id);
  const scenario = SCENARIOS.find((s) => s.id === activeId) || SCENARIOS[0];

  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-elevated">
      {/* Top bar */}
      <div className="flex items-center justify-between border-b border-line bg-canvas/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand text-white">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-bold text-ink">See Genie in Action</span>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            scenario.badgeTone === "safe"
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
              : "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200"
          }`}
        >
          {scenario.badgeTone === "safe" ? (
            <ShieldCheck className="h-3 w-3" />
          ) : (
            <AlertTriangle className="h-3 w-3" />
          )}
          {scenario.badge}
        </span>
      </div>

      {/* Scenario tabs */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-line bg-surface px-4 py-2.5 sm:px-5">
        {SCENARIOS.map((s) => {
          const active = s.id === activeId;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveId(s.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                active
                  ? "bg-ink text-white"
                  : "bg-canvas text-ink-muted hover:bg-sand hover:text-ink"
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Fixed-height body so switching tabs never jumps vertically */}
      <div
        key={scenario.id}
        className="animate-fade-up flex min-h-[390px] flex-col justify-between gap-3 p-4 sm:p-5"
      >
        <div className="space-y-3">
          {/* Right-aligned real chat bubble */}
          <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm bg-ink px-4 py-2.5 text-xs leading-relaxed text-white shadow-soft">
            “{scenario.userPrompt}”
          </div>

          {/* Safety checks */}
          <div className="w-full rounded-2xl border border-line bg-canvas p-3 text-[11px]">
            <p className="mb-1.5 flex items-center gap-1.5 font-bold text-brand">
              <Lock className="h-3.5 w-3.5" />
              Genie Safety Checks
            </p>
            <ul className="space-y-1.5 text-ink-muted">
              {scenario.steps.map((step) => (
                <li key={step.text} className="flex items-start gap-1.5">
                  {step.state === "waiting" ? (
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-veg" />
                  )}
                  <span className={step.state === "waiting" ? "font-medium text-amber-900" : ""}>
                    {step.text}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Matched dish preview card */}
        <div className="w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-soft">
          <div className="flex items-center gap-3 border-b border-line p-3">
            <img
              src={scenario.dish.image}
              alt={scenario.dish.name}
              className="h-16 w-16 shrink-0 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-xs font-bold text-ink">{scenario.dish.name}</p>
                <span className="shrink-0 text-xs font-bold text-brand">
                  {scenario.dish.priceLabel}
                </span>
              </div>
              <p className="truncate text-[11px] text-ink-muted">
                {scenario.dish.restaurant} · {scenario.dish.city}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-medium text-ink-subtle">
                <span className="inline-flex items-center gap-1 text-veg font-semibold">
                  <span className="inline-flex h-3 w-3 items-center justify-center rounded-[2px] border border-veg bg-green-50">
                    <span className="h-1.5 w-1.5 rounded-full bg-veg" />
                  </span>
                  Veg
                </span>
                <span className="inline-flex items-center gap-0.5 text-orange-600">
                  <Flame className="h-2.5 w-2.5" />
                  {scenario.dish.spiceLevel}/5
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <Clock className="h-2.5 w-2.5" />
                  {scenario.dish.eta}
                </span>
                <span className="truncate">{scenario.dish.tags}</span>
              </div>
            </div>
          </div>

          <div className="p-3">
            <p className="text-xs font-bold text-ink">{scenario.replyTitle}</p>
            <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
              {scenario.dish.billBreakdown}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-ink-subtle">{scenario.replyBody}</p>
            <Link
              href={scenario.ctaHref}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-soft px-3 py-2 text-[11px] font-bold text-brand transition hover:bg-brand hover:text-white"
            >
              {scenario.ctaLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
