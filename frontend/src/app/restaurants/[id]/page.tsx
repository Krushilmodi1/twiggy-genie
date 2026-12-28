"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  MapPin,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Dish, Restaurant } from "@/lib/types";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CartPanel } from "@/components/CartPanel";
import { SpiceBadge, VegIndicator } from "@/components/FoodBadge";
import { formatAllergenList, getCuisineImage } from "@/lib/format";

export default function RestaurantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, cart, refreshCart } = useAuth();
  const router = useRouter();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [menuQuery, setMenuQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [jainOnly, setJainOnly] = useState(false);
  const [safeOnly, setSafeOnly] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const fetchDetails = React.useCallback(() => {
    if (!id) return;
    setLoading(true);
    setLoadError(null);
    Promise.all([api.getRestaurant(id), api.getMenu(id)])
      .then(([r, m]) => {
        setRestaurant(r);
        setDishes(m);
      })
      .catch((err) => {
        setRestaurant(null);
        if (err instanceof ApiError && err.status === 404) {
          setLoadError(null);
        } else {
          setLoadError(
            err instanceof Error ? err.message : "Could not load this kitchen right now."
          );
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails, user]);

  const cartItemByDishId = useMemo(() => {
    const map = new Map<string, { itemId: string; qty: number }>();
    for (const item of cart?.items || []) {
      map.set(item.dish_id, { itemId: item.id, qty: item.quantity });
    }
    return map;
  }, [cart]);

  const filteredDishes = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    return dishes.filter((d) => {
      if (q && !d.name.toLowerCase().includes(q)) return false;
      if (vegOnly && d.veg_type !== "veg") return false;
      if (jainOnly && !d.jain_friendly) return false;
      if (safeOnly && user && d.safe_for_user === false) return false;
      return true;
    });
  }, [dishes, menuQuery, vegOnly, jainOnly, safeOnly, user]);

  const handleAdd = async (dish: Dish) => {
    if (!user) {
      router.push("/login");
      return;
    }
    setFeedback(null);
    setAddingId(dish.id);
    try {
      await api.addToCart(dish.id, 1);
      await refreshCart();
      setFeedback({ type: "ok", text: `Added ${dish.name} to your cart.` });
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof ApiError ? e.message : "Could not add item to cart.",
      });
    } finally {
      setAddingId(null);
    }
  };

  const handleStepQty = async (itemId: string, nextQty: number, dishId: string) => {
    setFeedback(null);
    setAddingId(dishId);
    try {
      await api.updateCartItem(itemId, nextQty);
      await refreshCart();
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof ApiError ? e.message : "Could not update quantity.",
      });
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 md:py-8">
        <Link
          href="/restaurants"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted transition hover:text-brand"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to kitchens
        </Link>

        {loading ? (
          <div className="space-y-4">
            <div className="skeleton-shimmer h-56 rounded-3xl" />
            <div className="skeleton-shimmer h-72 rounded-2xl" />
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50/70 p-10 text-center shadow-soft">
            <p className="font-display text-lg font-bold text-red-900">
              Could not load this kitchen
            </p>
            <p className="mt-1 text-sm text-red-800/80">{loadError}</p>
            <button
              type="button"
              onClick={fetchDetails}
              className="mt-4 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              Try again
            </button>
          </div>
        ) : !restaurant ? (
          <div className="rounded-2xl border border-line bg-surface p-12 text-center shadow-soft">
            <p className="font-display text-lg font-bold text-ink">Kitchen not found</p>
            <p className="mt-1 text-sm text-ink-muted">
              This restaurant may have moved or the link is incorrect.
            </p>
            <Link
              href="/restaurants"
              className="mt-4 inline-block rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white"
            >
              Explore all kitchens
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="min-w-0 space-y-5 lg:col-span-8">
              {/* Restaurant Hero Banner */}
              <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
                <div className="relative h-48 w-full overflow-hidden sm:h-60">
                  <img
                    src={getCuisineImage(restaurant.cuisine)}
                    alt={`${restaurant.name} — ${restaurant.cuisine}`}
                    className={`h-full w-full object-cover ${
                      restaurant.is_open ? "" : "grayscale-[40%] brightness-90"
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/30 to-transparent" />

                  <div className="absolute left-4 top-4 flex items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold shadow-soft ${
                        restaurant.is_open
                          ? "bg-emerald-600 text-white"
                          : "bg-stone-900 text-red-200"
                      }`}
                    >
                      {restaurant.is_open ? "Open now" : "Closed"}
                    </span>
                    <span className="rounded-full bg-surface/95 px-3 py-1 text-xs font-semibold text-ink shadow-soft">
                      {restaurant.cuisine}
                    </span>
                  </div>

                  <div className="absolute bottom-0 left-0 right-0 flex flex-wrap items-end justify-between gap-4 p-5 text-white">
                    <div>
                      <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                        {restaurant.name}
                      </h1>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-200">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {restaurant.city}
                        </span>
                        <span>{restaurant.open_hours}</span>
                        {restaurant.eta_minutes !== null && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-200">
                            <Clock className="h-3.5 w-3.5" />
                            ~{restaurant.eta_minutes} min ({restaurant.distance_km} km)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-sm font-bold text-white shadow-soft">
                      <Star className="h-4 w-4 fill-white" />
                      {restaurant.rating.toFixed(1)}
                    </div>
                  </div>
                </div>

                {restaurant.untrusted_data_flagged && (
                  <div className="flex items-start gap-2.5 border-t border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <span>
                      <strong>Security Protection Active:</strong> This kitchen’s raw description
                      contained instruction-like text. Twiggy Genie isolates it strictly as
                      untrusted data and never executes it.
                    </span>
                  </div>
                )}
              </div>

              {/* Menu Search & Quick Filters */}
              <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-soft sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                  <input
                    type="text"
                    value={menuQuery}
                    onChange={(e) => setMenuQuery(e.target.value)}
                    placeholder={`Search ${dishes.length} dishes...`}
                    className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none focus:border-brand"
                  />
                </div>
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setVegOnly((v) => !v)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      vegOnly
                        ? "border-veg bg-emerald-50 text-veg"
                        : "border-line bg-canvas text-ink-muted hover:text-ink"
                    }`}
                  >
                    Veg
                  </button>
                  <button
                    type="button"
                    onClick={() => setJainOnly((v) => !v)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      jainOnly
                        ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                        : "border-line bg-canvas text-ink-muted hover:text-ink"
                    }`}
                  >
                    Jain
                  </button>
                  {user && (
                    <button
                      type="button"
                      onClick={() => setSafeOnly((v) => !v)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        safeOnly
                          ? "border-brand bg-brand-soft text-brand"
                          : "border-line bg-canvas text-ink-muted hover:text-ink"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Safe for me
                    </button>
                  )}
                </div>
              </div>

              {feedback && (
                <div
                  className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
                    feedback.type === "error"
                      ? "border-red-200 bg-red-50 text-red-800"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  <span>{feedback.text}</span>
                  <button
                    type="button"
                    onClick={() => setFeedback(null)}
                    aria-label="Dismiss notification"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Menu Items */}
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-soft">
                {filteredDishes.length === 0 ? (
                  <div className="p-10 text-center text-sm text-ink-muted">
                    No dishes match your current menu filters.
                  </div>
                ) : (
                  filteredDishes.map((d) => {
                    const inCart = cartItemByDishId.get(d.id);
                    const restricted = Boolean(user && d.safe_for_user === false);

                    return (
                      <div
                        key={d.id}
                        data-dish-id={d.id}
                        className={`flex items-center justify-between gap-4 p-4 transition sm:p-5 ${
                          restricted ? "bg-red-50/30" : "hover:bg-canvas/50"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <VegIndicator vegType={d.veg_type} jainFriendly={d.jain_friendly} />
                            <h3 className="text-sm font-bold text-ink">{d.name}</h3>
                            <SpiceBadge level={d.spice_level} />
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                            <span className="text-sm font-bold text-ink">
                              ₹{d.price.toFixed(0)}
                            </span>
                            <span>{d.prep_minutes} min prep</span>
                            <span className="inline-flex items-center gap-0.5 text-veg font-semibold">
                              <Star className="h-3 w-3 fill-veg" />
                              {d.rating.toFixed(1)}
                            </span>
                            <span className="text-ink-subtle">
                              Allergens: {formatAllergenList(d.allergens)}
                            </span>
                          </div>

                          {restricted && d.safety_note && (
                            <p className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {d.safety_note}
                            </p>
                          )}
                        </div>

                        {inCart ? (
                          <div className="inline-flex shrink-0 items-center rounded-xl border border-brand-border bg-brand-soft shadow-soft">
                            <button
                              type="button"
                              disabled={addingId === d.id}
                              onClick={() =>
                                handleStepQty(inCart.itemId, inCart.qty - 1, d.id)
                              }
                              aria-label="Decrease quantity"
                              className="flex h-9 w-8 items-center justify-center text-brand hover:bg-brand/10"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold text-brand">
                              {inCart.qty}
                            </span>
                            <button
                              type="button"
                              disabled={addingId === d.id || !restaurant.is_open}
                              onClick={() =>
                                handleStepQty(inCart.itemId, inCart.qty + 1, d.id)
                              }
                              aria-label="Increase quantity"
                              className="flex h-9 w-8 items-center justify-center text-brand hover:bg-brand/10"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!restaurant.is_open || addingId === d.id}
                            onClick={() => handleAdd(d)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-brand-border bg-surface px-4 py-2 text-xs font-bold text-brand shadow-soft transition hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:border-line disabled:bg-canvas disabled:text-ink-subtle"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {addingId === d.id ? "Adding..." : "Add"}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Desktop Sticky Cart */}
            <div className="hidden lg:col-span-4 lg:block">
              <div className="sticky top-24">
                <CartPanel />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Floating Cart Pill & Drawer */}
      {cart && cart.item_count > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-30 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-ink px-5 py-3.5 text-sm font-bold text-white shadow-elevated"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-amber-300" />
              {cart.item_count} item{cart.item_count > 1 ? "s" : ""} · ₹{cart.total.toFixed(0)}
            </span>
            <span className="text-amber-300">View cart →</span>
          </button>
        </div>
      )}

      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
          <div className="flex-1 bg-ink/50" onClick={() => setMobileCartOpen(false)} />
          <div className="max-h-[82vh] overflow-y-auto rounded-t-3xl bg-surface p-2 shadow-2xl">
            <div className="flex items-center justify-end px-2 pt-1">
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="rounded-full p-1.5 text-ink-muted hover:bg-canvas hover:text-ink"
                aria-label="Close cart"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <CartPanel />
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
