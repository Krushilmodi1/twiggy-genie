"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, MapPin, Package, Radio, XCircle } from "lucide-react";
import { api, API_BASE, ApiError, getStoredToken } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Order } from "@/lib/types";
import { Navbar } from "@/components/Navbar";
import { OrderTimeline } from "@/components/OrderTimeline";

export default function OrdersPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [fetching, setFetching] = useState(true);
  const [liveConnected, setLiveConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const loadOrders = useCallback(async () => {
    try {
      const data = await api.listOrders();
      setOrders(data);
    } catch {
      // ignore
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    loadOrders();

    // Live SSE order status updates scoped strictly to authenticated user
    const token = getStoredToken();
    if (!token) return;
    const es = new EventSource(`${API_BASE}/api/orders/events/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener("connected", () => setLiveConnected(true));
    es.addEventListener("order_status", (e) => {
      try {
        const data = JSON.parse(e.data);
        setToast(data.message || `Order ${data.order_id} → ${data.status}`);
        setTimeout(() => setToast(null), 5000);
      } catch {
        // ignore
      }
      loadOrders();
    });
    es.onerror = () => setLiveConnected(false);

    return () => {
      es.close();
      setLiveConnected(false);
    };
  }, [user, loadOrders]);

  const handleCancel = async (orderId: string) => {
    setError(null);
    try {
      await api.cancelOrder(orderId, "Cancelled from Orders page");
      await loadOrders();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not cancel order.");
    }
  };

  if (loading || !user) return null;

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">Your Orders</h1>
            <p className="mt-1 text-sm text-ink-muted">
              Live lifecycle progression powered by background order simulator & SSE.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              liveConnected ? "bg-emerald-50 text-emerald-700" : "bg-surface text-ink-subtle border border-line"
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            {liveConnected ? "Live updates on" : "Reconnecting..."}
          </span>
        </div>

        {toast && (
          <div className="mb-4 rounded-xl border border-brand-border bg-brand-soft px-4 py-3 text-xs font-semibold text-brand">
            {toast}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
            {error}
          </div>
        )}

        {fetching ? (
          <div className="space-y-4">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="h-44 animate-pulse rounded-2xl border border-line bg-surface" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-12 text-center shadow-soft">
            <Package className="mx-auto mb-3 h-8 w-8 text-ink-subtle" />
            <p className="text-sm font-semibold text-ink">No orders placed yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Start a chat with Genie to place your first verified order.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-line bg-surface p-5 shadow-soft"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-ink">{order.restaurant_name}</h2>
                      <code className="rounded bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-muted border border-line">
                        {order.id}
                      </code>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-brand" />
                        ETA ~{order.eta_minutes} min
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-ink-subtle" />
                        {order.delivery_address}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-ink">₹{order.total.toFixed(2)}</p>
                    <p className="text-[11px] font-semibold uppercase text-brand">{order.status.replaceAll("_", " ")}</p>
                  </div>
                </div>

                <div className="py-4">
                  <OrderTimeline status={order.status} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                  <div className="text-xs text-ink-muted">
                    {order.items.map((i) => `${i.quantity}× ${i.dish_name}`).join(", ")}
                  </div>
                  {order.can_cancel && (
                    <button
                      type="button"
                      onClick={() => handleCancel(order.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel order
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
