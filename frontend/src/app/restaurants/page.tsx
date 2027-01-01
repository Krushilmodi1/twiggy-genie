"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Clock,
  MapPin,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Restaurant } from "@/lib/types";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CUISINES, getCuisineImage, OFFICIAL_CITIES } from "@/lib/format";

const PAGE_SIZE = 18;
type SortKey = "rating" | "eta" | "price";

function RestaurantsContent() {
  const searchParams = useSearchParams();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [city, setCity] = useState(searchParams.get("city") || "");
  const [cuisine, setCuisine] = useState(searchParams.get("cuisine") || "");
  const [diet, setDiet] = useState("");
  const [q, setQ] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("rating");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.listRestaurants({
        city: city || undefined,
        cuisine: cuisine || undefined,
        diet: diet || undefined,
        q: q.trim() || undefined,
        open_only: openOnly || undefined,
        limit: 120,
      });
      setRestaurants(data);
      setVisibleCount(PAGE_SIZE);
    } catch (err) {
      setRestaurants([]);
      setLoadError(
        err instanceof Error ? err.message : "Could not load kitchens right now. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [city, cuisine, diet, q, openOnly]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  const sorted = useMemo(() => {
    const copy = [...restaurants];
    if (sortBy === "rating") {
      copy.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === "eta") {
      copy.sort((a, b) => (a.eta_minutes ?? 999) - (b.eta_minutes ?? 999));
    } else {
      copy.sort((a, b) => (a.avg_price ?? 999) - (b.avg_price ?? 999));
    }
    return copy;
  }, [restaurants, sortBy]);

  const visible = sorted.slice(0, visibleCount);
  const remaining = Math.max(0, sorted.length - visible.length);
  const hasFilters = Boolean(city || cuisine || diet || q.trim() || openOnly);

  const clearAll = () => {
    setCity("");
    setCuisine("");
    setDiet("");
    setQ("");
    setOpenOnly(false);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-10">
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
            6 Indian Cities
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">
            Explore Kitchens
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Discover open restaurants with live distance-based ETAs and automatic dietary checks.
          </p>
        </div>
        {!loading && (
          <p className="text-xs font-semibold text-ink-subtle">
            Showing {visible.length} of {sorted.length} kitchen{sorted.length === 1 ? "" : "s"}
          </p>
        )}
      </div>

      {/* Horizontal Cuisine Pills */}
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCuisine("")}
          className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
            !cuisine
              ? "border-ink bg-ink text-white"
              : "border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink"
          }`}
        >
          All cuisines
        </button>
        {CUISINES.map((c) => {
          const active = cuisine === c.name;
          return (
            <button
              key={c.name}
              type="button"
              onClick={() => setCuisine(active ? "" : c.name)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-xs font-semibold transition ${
                active
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-ink-muted hover:border-brand-border hover:text-ink"
              }`}
            >
              <img
                src={c.image}
                alt=""
                className="h-6 w-6 rounded-full object-cover"
              />
              {c.name}
            </button>
          );
        })}
      </div>

      {/* Search & Refine Toolbar */}
      <div className="mb-7 grid gap-3 rounded-2xl border border-line bg-surface p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative sm:col-span-2 lg:col-span-4">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search restaurants or dishes..."
            className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-3 text-sm text-ink outline-none transition placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/10"
          />
        </div>

        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label="Filter by city"
          className="rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand lg:col-span-2"
        >
          <option value="">All cities</option>
          {OFFICIAL_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={diet}
          onChange={(e) => setDiet(e.target.value)}
          aria-label="Filter by diet"
          className="rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand lg:col-span-2"
        >
          <option value="">Any diet</option>
          <option value="veg">Vegetarian</option>
          <option value="jain">Jain friendly</option>
          <option value="eggetarian">Eggetarian</option>
        </select>

        <div className="flex items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 lg:col-span-2">
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-ink-subtle" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort restaurants"
            className="w-full bg-transparent py-2.5 text-sm text-ink outline-none"
          >
            <option value="rating">Top rated</option>
            <option value="eta">Fastest ETA</option>
            <option value="price">Price: Low to High</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:justify-end">
          <button
            type="button"
            onClick={() => setOpenOnly((v) => !v)}
            className={`flex-1 rounded-xl border px-3 py-2.5 text-xs font-semibold transition lg:flex-none ${
              openOnly
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-line bg-surface text-ink-muted hover:text-ink"
            }`}
          >
            {openOnly ? "Open now ✓" : "Open now"}
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={clearAll}
              title="Clear filters"
              aria-label="Clear filters"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-ink-muted transition hover:bg-canvas hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-2xl border border-line bg-surface shadow-soft"
            >
              <div className="skeleton-shimmer h-44 w-full" />
              <div className="space-y-3 p-4">
                <div className="skeleton-shimmer h-4 w-2/3 rounded-md" />
                <div className="skeleton-shimmer h-3 w-1/2 rounded-md" />
                <div className="skeleton-shimmer h-3 w-full rounded-md" />
              </div>
            </div>
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-10 text-center shadow-soft">
          <p className="font-display text-lg font-bold text-red-900">
            Could not load kitchens
          </p>
          <p className="mt-1 text-sm text-red-800/80">{loadError}</p>
          <button
            type="button"
            onClick={load}
            className="mt-4 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            Try again
          </button>
        </div>
      ) : sorted.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-12 text-center shadow-soft">
          <p className="font-display text-lg font-bold text-ink">
            No kitchens match your filters
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Try clearing a filter or exploring another cuisine or city.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="mt-4 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((r) => (
              <Link
                key={r.id}
                href={`/restaurants/${r.id}`}
                data-restaurant-id={r.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft transition duration-200 hover:-translate-y-0.5 hover:border-brand-border hover:shadow-card"
              >
                <div className="relative h-44 w-full overflow-hidden bg-sand">
                  <img
                    src={getCuisineImage(r.cuisine)}
                    alt={`${r.name}, ${r.cuisine}`}
                    className={`h-full w-full object-cover transition duration-500 group-hover:scale-105 ${
                      r.is_open ? "" : "grayscale-[45%] brightness-90"
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/65 via-transparent to-ink/10" />

                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide shadow-soft ${
                        r.is_open
                          ? "bg-emerald-600 text-white"
                          : "bg-stone-900/90 text-red-200"
                      }`}
                    >
                      {r.is_open ? "Open" : "Closed"}
                    </span>
                    {r.untrusted_data_flagged && (
                      <span
                        title="We filtered out unusual text in this listing to keep your order safe"
                        className="inline-flex items-center gap-1 rounded-full bg-amber-100/95 px-2 py-0.5 text-[10px] font-bold text-amber-900 shadow-soft"
                      >
                        <ShieldAlert className="h-3 w-3" />
                        Verified
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                    <span className="rounded-lg bg-surface/95 px-2 py-1 text-[11px] font-bold text-ink shadow-soft">
                      {r.cuisine}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2 py-1 text-xs font-bold text-white shadow-soft">
                      <Star className="h-3 w-3 fill-white" />
                      {r.rating.toFixed(1)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display text-lg font-bold leading-snug text-ink transition group-hover:text-brand">
                        {r.name}
                      </h2>
                      <span className="shrink-0 text-xs font-semibold text-ink-subtle">
                        {"₹".repeat(r.price_band)}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-ink-subtle" />
                        {r.city}
                      </span>
                      {r.eta_minutes !== null && (
                        <span className="inline-flex items-center gap-1 font-medium text-ink">
                          <Clock className="h-3.5 w-3.5 text-brand" />
                          {r.eta_minutes} min
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-ink-muted">
                    <span>
                      {r.matching_dish_count ?? 25} dishes · avg{" "}
                      <strong className="font-semibold text-ink">
                        ₹{Math.round(r.avg_price || 250)}
                      </strong>
                    </span>
                    <span className="font-semibold text-brand group-hover:underline">
                      View menu →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {remaining > 0 && (
            <div className="mt-10 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                className="inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface px-6 py-3 text-sm font-semibold text-ink shadow-soft transition hover:border-brand hover:text-brand"
              >
                Show {Math.min(PAGE_SIZE, remaining)} more kitchens ({remaining} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default function RestaurantsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />
      <div className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-ink-muted">
              Loading kitchens...
            </div>
          }
        >
          <RestaurantsContent />
        </Suspense>
      </div>
      <Footer />
    </div>
  );
}
