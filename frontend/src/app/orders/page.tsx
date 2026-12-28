"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Clock, Compass, MapPin, MessageSquare, Package, Radio, XCircle } from "lucide-react";
import { api, API_BASE, ApiError, getStoredToken } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Order } from "@/lib/types";
import { Navbar } from "@/components/Navbar";
import { OrderTimeline } from "@/components/OrderTimeline";

function OrdersContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");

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
    const es = new EventSource(
      `${API_BASE}/api/orders/events/stream?token=${encodeURIComponent(token)}`
    );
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
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 md:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
            Live Order Tracking
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">
            Your Orders
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Watch every order move live from kitchen prep to your doorstep.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
            liveConnected
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
              : "border border-line bg-surface text-ink-subtle"
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          {liveConnected ? "Live updates on" : "Reconnecting..."}
        </span>
      </div>

      {toast && (
        <div className="mb-4 rounded-xl border border-brand-border bg-brand-soft px-4 py-3 text-xs font-semibold text-brand shadow-soft">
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
            <div key={i} className="skeleton-shimmer h-44 rounded-3xl border border-line" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-line bg-surface p-12 text-center shadow-card">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <Package className="h-7 w-7" />
          </div>
          <p className="font-display text-xl font-bold text-ink">No orders placed yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink-muted">
            Start a chat with Genie or browse menus across 120 kitchens to place your first safe order.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/app"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-brand-hover"
            >
              <MessageSquare className="h-4 w-4" />
              Order with Genie
            </Link>
            <Link
              href="/restaurants"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-canvas"
            >
              <Compass className="h-4 w-4 text-brand" />
              Explore menus
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const highlighted = highlightId === order.id;
            return (
              <div
                key={order.id}
                className={`rounded-3xl border bg-surface p-5 shadow-soft transition sm:p-6 ${
                  highlighted ? "border-brand ring-2 ring-brand/15" : "border-line"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-bold text-ink">
                        {order.restaurant_name}
                      </h2>
                      <code className="rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-muted">
                        {order.id}
                      </code>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                      <span className="inline-flex items-center gap-1 font-medium text-ink">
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
                    <p className="font-display text-lg font-extrabold text-ink">
                      ₹{order.total.toFixed(2)}
                    </p>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                      {order.status.replaceAll("_", " ")}
                    </p>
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
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel order
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}

export default function OrdersPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-ink-muted">
            Loading orders...
          </div>
        }
      >
        <OrdersContent />
      </Suspense>
    </div>
  );
}
