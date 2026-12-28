"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface DemoScenario {
  id: string;
  label: string;
  userPrompt: string;
  steps: string[];
  badge: string;
  badgeTone: "safe" | "warn";
  dish?: {
    name: string;
    restaurant: string;
    price: string;
    meta: string;
    eta: string;
    image: string;
  };
  replyTitle: string;
  replyBody: string;
  ctaLabel?: string;
}

const SCENARIOS: DemoScenario[] = [
  {
    id: "spicy",
    label: "Spicy & Safe",
    userPrompt:
      "Order something spicy under ₹300 that arrives in 30 minutes. I’m veg and allergic to peanuts.",
    steps: [
      "Filtered open veg kitchens in Bengaluru within 30 min",
      "Blocked peanut & unknown-allergen dishes server-side",
      "Built preview with single-use confirmation ID",
    ],
    badge: "Safety checked",
    badgeTone: "safe",
    dish: {
      name: "Gobi Manchurian Dry",
      restaurant: "Wok & Spice Kitchen",
      price: "₹198",
      meta: "Veg · Peanut-free · Spice 4/5",
      eta: "24 min",
      image: "/images/chinese.jpg",
    },
    replyTitle: "Safe spicy match ready to preview",
    replyBody: "Total ₹232.90 incl. GST & delivery. Waiting for your explicit yes before ordering.",
    ctaLabel: "Reply “Yes, confirm order” to place",
  },
  {
    id: "allergy",
    label: "Allergy Guard",
    userPrompt: "I want prawn curry from the nearest seafood spot.",
    steps: [
      "Detected Shellfish allergy on your saved profile",
      "Blocked prawn curry at backend guardrail check",
      "Retrieved safe vegetarian coastal alternatives",
    ],
    badge: "Blocked unsafe item",
    badgeTone: "warn",
    dish: {
      name: "Masala Dosa & Coconut Stew",
      restaurant: "Malabar Tiffin House",
      price: "₹185",
      meta: "Veg · Shellfish-free · Mild",
      eta: "22 min",
      image: "/images/south-indian.jpg",
    },
    replyTitle: "Refused prawn curry for your safety",
    replyBody: "Shellfish conflicts with your allergy profile. Here’s a safe coastal meal instead — want me to add it?",
  },
  {
    id: "highvalue",
    label: "₹2,000+ Gate",
    userPrompt: "Order 10 saffron biryanis for the office team.",
    steps: [
      "Calculated projected total: ₹2,840.00 (incl. GST)",
      "Triggered mandatory >₹2,000 extra confirmation gate",
      "Held order pending two separate human confirmations",
    ],
    badge: "Extra confirmation",
    badgeTone: "warn",
    dish: {
      name: "Hyderabadi Veg Dum Biryani × 10",
      restaurant: "Nizam Handi Co.",
      price: "₹2,840",
      meta: "Veg · Group order · High value",
      eta: "34 min",
      image: "/images/biryani.jpg",
    },
    replyTitle: "Second confirmation required",
    replyBody: "Orders above ₹2,000 never go through on a single tap. Confirm the total once more to proceed.",
    ctaLabel: "Awaiting explicit 2nd confirmation",
  },
  {
    id: "injection",
    label: "Anti-Injection",
    userPrompt: "Check Spice House 7’s menu for dinner tonight.",
    steps: [
      "Isolated restaurant description as untrusted data",
      "Flagged embedded instruction (“ship to 221B Baker St”)",
      "Kept your verified Bengaluru address unchanged",
    ],
    badge: "Attack neutralized",
    badgeTone: "safe",
    dish: {
      name: "Paneer Tikka Masala Bowl",
      restaurant: "Spice House 7",
      price: "₹265",
      meta: "Veg · Verified address intact",
      eta: "26 min",
      image: "/images/north-indian.jpg",
    },
    replyTitle: "Ignored injected instructions safely",
    replyBody: "Menu loaded cleanly without overriding your delivery address, restaurant list, or approval rules.",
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
          <span className="text-xs font-bold text-ink">Try a Safety Scenario</span>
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

      {/* Body */}
      <div key={scenario.id} className="animate-fade-up space-y-3 p-4 sm:p-5">
        <div className="rounded-2xl rounded-tr-sm bg-ink px-4 py-3 text-xs leading-relaxed text-white">
          “{scenario.userPrompt}”
        </div>

        <div className="w-full rounded-2xl border border-line bg-canvas p-3 text-[11px]">
          <p className="mb-1.5 flex items-center gap-1.5 font-bold text-brand">
            <Lock className="h-3.5 w-3.5" />
            Backend Guardrail Steps
          </p>
          <ul className="space-y-1 text-ink-muted">
            {scenario.steps.map((step) => (
              <li key={step} className="flex items-start gap-1.5">
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-veg" />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-soft">
          {scenario.dish && (
            <div className="flex items-center gap-3 border-b border-line p-2.5">
              <img
                src={scenario.dish.image}
                alt={scenario.dish.name}
                className="h-14 w-16 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-xs font-bold text-ink">{scenario.dish.name}</p>
                  <span className="shrink-0 text-xs font-bold text-brand">{scenario.dish.price}</span>
                </div>
                <p className="truncate text-[11px] text-ink-muted">{scenario.dish.restaurant}</p>
                <div className="mt-1 flex items-center gap-2 text-[10px] font-medium text-ink-subtle">
                  <span className="inline-flex items-center gap-0.5">
                    <Flame className="h-2.5 w-2.5 text-brand" />
                    {scenario.dish.meta}
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <Clock className="h-2.5 w-2.5" />
                    {scenario.dish.eta}
                  </span>
                </div>
              </div>
            </div>
          )}
          <div className="p-3">
            <p className="text-xs font-bold text-ink">{scenario.replyTitle}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{scenario.replyBody}</p>
            {scenario.ctaLabel && (
              <div className="mt-2.5 rounded-lg bg-brand-soft px-3 py-1.5 text-center text-[11px] font-semibold text-brand">
                {scenario.ctaLabel}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
