"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Clock, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { OrderPreview } from "@/lib/types";
import { VegIndicator } from "./FoodBadge";

export function CartPanel({ onOrderPlaced }: { onOrderPlaced?: (orderId: string) => void }) {
  const { cart, refreshCart } = useAuth();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [highValueAck, setHighValueAck] = useState(false);

  const handleQty = async (itemId: string, newQty: number) => {
    setError(null);
    setPreview(null);
    setBusyId(itemId);
    try {
      await api.updateCartItem(itemId, newQty);
      await refreshCart();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update quantity.");
    } finally {
      setBusyId(null);
    }
  };

  const handleClear = async () => {
    setError(null);
    setPreview(null);
    setBusyId("clear");
    try {
      await api.clearCart();
      await refreshCart();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not clear cart.");
    } finally {
      setBusyId(null);
    }
  };

  const handlePreview = async () => {
    setError(null);
    setHighValueAck(false);
    setBusyId("preview");
    try {
      const p = await api.previewOrder();
      setPreview(p);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not prepare order preview.");
    } finally {
      setBusyId(null);
    }
  };

  const handlePlaceOrder = async () => {
    if (!preview) return;
    setError(null);
    setBusyId("place");
    try {
      const order = await api.placeOrder(preview.confirmation_id, highValueAck);
      setPreview(null);
      await refreshCart();
      if (onOrderPlaced) {
        onOrderPlaced(order.id);
      } else {
        router.push(`/orders?highlight=${order.id}`);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Order placement failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <aside className="flex h-full flex-col rounded-2xl border border-line bg-surface shadow-soft">
      <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-brand" />
          <h2 className="text-sm font-semibold text-ink">Your Cart</h2>
          {cart && cart.item_count > 0 && (
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
              {cart.item_count}
            </span>
          )}
        </div>
        {cart && cart.items.length > 0 && (
          <button
            onClick={handleClear}
            disabled={busyId === "clear"}
            className="text-xs font-medium text-ink-subtle transition hover:text-nonveg"
          >
            Clear
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3">
        {error && (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!cart || cart.items.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-ink-subtle">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-ink">Your cart is empty</p>
            <p className="mt-1 max-w-[200px] text-xs text-ink-subtle">
              Ask Genie for a dish or browse restaurants to start ordering.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {cart.restaurant_name && (
              <div className="rounded-xl bg-canvas px-3 py-2">
                <p className="text-xs font-semibold text-ink">{cart.restaurant_name}</p>
                {cart.eta_minutes !== null && (
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-muted">
                    <Clock className="h-3 w-3 text-brand" />
                    Est. {cart.eta_minutes} min · {cart.distance_km} km
                  </p>
                )}
              </div>
            )}

            <div className="divide-y divide-line">
              {cart.items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <VegIndicator vegType={item.veg_type} jainFriendly={item.jain_friendly} />
                      <p className="truncate text-xs font-semibold text-ink">{item.dish_name}</p>
                    </div>
                    <p className="mt-1 text-[11px] text-ink-subtle">
                      ₹{item.unit_price.toFixed(0)} each
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <div className="inline-flex items-center rounded-lg border border-line bg-canvas">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleQty(item.id, item.quantity - 1)}
                        className="flex h-6 w-6 items-center justify-center text-ink-muted hover:text-ink"
                        aria-label="Decrease quantity"
                      >
                        {item.quantity === 1 ? (
                          <Trash2 className="h-3 w-3 text-nonveg" />
                        ) : (
                          <Minus className="h-3 w-3" />
                        )}
                      </button>
                      <span className="w-6 text-center text-xs font-semibold text-ink">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleQty(item.id, item.quantity + 1)}
                        className="flex h-6 w-6 items-center justify-center text-ink-muted hover:text-ink"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-xs font-semibold text-ink">
                      ₹{item.line_total.toFixed(0)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {cart.warnings && cart.warnings.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-2.5">
                {cart.warnings.map((w, i) => (
                  <p key={i} className="flex items-start gap-1.5 text-[11px] text-amber-900">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>{w}</span>
                  </p>
                ))}
              </div>
            )}

            <div className="space-y-1.5 border-t border-line pt-3 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>Subtotal</span>
                <span>₹{cart.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>GST (5%)</span>
                <span>₹{cart.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Delivery fee</span>
                <span>{cart.delivery_fee === 0 ? "FREE" : `₹${cart.delivery_fee.toFixed(2)}`}</span>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-sm font-bold text-ink">
                <span>Total</span>
                <span>₹{cart.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {cart && cart.items.length > 0 && (
        <div className="border-t border-line p-4">
          {!preview ? (
            <button
              type="button"
              onClick={handlePreview}
              disabled={busyId === "preview"}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {busyId === "preview" ? "Preparing summary..." : "Preview Order"}
            </button>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-brand-border bg-brand-soft p-3">
              <p className="text-xs font-semibold text-ink">Confirm Order Placement</p>
              <p className="text-[11px] text-ink-muted">
                Delivering to <span className="font-medium text-ink">{preview.delivery_address}</span> · Total{" "}
                <span className="font-bold text-ink">₹{preview.total.toFixed(2)}</span> · ~{preview.eta_minutes} min
              </p>

              {preview.requires_high_value_ack && (
                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-900">
                  <input
                    type="checkbox"
                    checked={highValueAck}
                    onChange={(e) => setHighValueAck(e.target.checked)}
                    className="mt-0.5 accent-brand"
                  />
                  <span>
                    I explicitly confirm placing this high-value order exceeding ₹{preview.high_value_threshold}.
                  </span>
                </label>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyId === "place" || (preview.requires_high_value_ack && !highValueAck)}
                  onClick={handlePlaceOrder}
                  className="flex-1 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                >
                  {busyId === "place" ? "Placing..." : "Confirm & Place"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
