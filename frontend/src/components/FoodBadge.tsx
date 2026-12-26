import React from "react";
import { Flame } from "lucide-react";

export function VegIndicator({
  vegType,
  jainFriendly = false,
}: {
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly?: boolean;
}) {
  const color =
    vegType === "veg"
      ? "border-veg text-veg bg-green-50"
      : vegType === "egg"
      ? "border-egg text-egg bg-amber-50"
      : "border-nonveg text-nonveg bg-red-50";

  const dot =
    vegType === "veg" ? "bg-veg" : vegType === "egg" ? "bg-egg" : "bg-nonveg";

  const label = vegType === "veg" ? "Veg" : vegType === "egg" ? "Egg" : "Non-veg";

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        title={label}
        className={`inline-flex h-4 w-4 items-center justify-center rounded-[3px] border ${color}`}
      >
        <span className={`h-2 w-2 rounded-full ${dot}`} />
      </span>
      {jainFriendly && (
        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
          JAIN
        </span>
      )}
    </span>
  );
}

export function SpiceBadge({ level }: { level: number }) {
  if (level <= 0) {
    return (
      <span className="text-[11px] font-medium text-ink-subtle">Mild</span>
    );
  }
  const color =
    level >= 4 ? "text-red-600" : level === 3 ? "text-orange-600" : "text-amber-600";
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-medium ${color}`}>
      <Flame className="h-3 w-3" />
      {level}/5
    </span>
  );
}
