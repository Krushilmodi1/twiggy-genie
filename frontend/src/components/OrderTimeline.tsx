import React from "react";
import { Check, ChefHat, Clock, PackageCheck, Truck, XCircle } from "lucide-react";
import type { Order } from "@/lib/types";

const STEPS = [
  { key: "PLACED", label: "Placed", icon: Clock },
  { key: "ACCEPTED", label: "Accepted", icon: Check },
  { key: "PREPARING", label: "Preparing", icon: ChefHat },
  { key: "OUT_FOR_DELIVERY", label: "On the way", icon: Truck },
  { key: "DELIVERED", label: "Delivered", icon: PackageCheck },
] as const;

export function OrderTimeline({ status }: { status: Order["status"] }) {
  if (status === "CANCELLED") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
        <XCircle className="h-4 w-4" />
        Order Cancelled
      </div>
    );
  }

  const activeIdx = STEPS.findIndex((s) => s.key === status);

  return (
    <div className="grid grid-cols-5 gap-1 pt-1">
      {STEPS.map((step, idx) => {
        const Icon = step.icon;
        const done = idx < activeIdx;
        const current = idx === activeIdx;
        return (
          <div key={step.key} className="flex flex-col items-center text-center">
            <div className="relative flex w-full items-center justify-center">
              {idx > 0 && (
                <div
                  className={`absolute left-0 right-1/2 top-1/2 h-0.5 -translate-y-1/2 ${
                    idx <= activeIdx ? "bg-brand" : "bg-line"
                  }`}
                />
              )}
              {idx < STEPS.length - 1 && (
                <div
                  className={`absolute left-1/2 right-0 top-1/2 h-0.5 -translate-y-1/2 ${
                    idx < activeIdx ? "bg-brand" : "bg-line"
                  }`}
                />
              )}
              <div
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 transition ${
                  current
                    ? "border-brand bg-brand text-white"
                    : done
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-line bg-surface text-ink-subtle"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
            </div>
            <span
              className={`mt-1.5 text-[10px] font-medium leading-tight sm:text-[11px] ${
                current ? "font-semibold text-brand" : done ? "text-ink" : "text-ink-subtle"
              }`}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
