import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LogOut,
  Package,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { Order } from '../types.ts';
import { formatDate, formatDateTime, formatPrice, ORDER_STATUS_META } from '../lib/format.ts';
import { ProductImage } from './ProductImage.tsx';

interface OrdersViewProps {
  highlightedOrderNumber?: string | null;
  onOpenAdmin?: () => void;
}

const PROGRESS_STEPS = [
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'shipped', label: 'In Transit' },
  { key: 'delivered', label: 'Delivered' },
];

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case 'delivered':
      return <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />;
    case 'shipped':
      return <Truck className="w-4 h-4 text-[#1E40AF] shrink-0" />;
    case 'preparing':
      return <Package className="w-4 h-4 text-amber-700 shrink-0" />;
    case 'cancelled':
      return <XCircle className="w-4 h-4 text-red-700 shrink-0" />;
    default:
      return <Clock className="w-4 h-4 text-[#1E40AF] shrink-0" />;
  }
}

function OrderCard({ order, defaultExpanded }: { order: Order; defaultExpanded?: boolean }) {
  const [expanded, setExpanded] = useState(Boolean(defaultExpanded));
  const statusMeta = ORDER_STATUS_META[order.status] || {
    label: order.status,
    textClass: 'text-stone-700',
    borderClass: 'border-stone-300 bg-stone-50',
  };

  const activeStepIndex = PROGRESS_STEPS.findIndex((s) => s.key === order.status);
  const isCancelled = order.status === 'cancelled';

  return (
    <article className="bg-white border border-stone-200 p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-3">
            <h3 className="font-mono text-base font-semibold text-[#141413] tabular-nums">
              {order.orderNumber}
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium border ${statusMeta.borderClass} ${statusMeta.textClass}`}
            >
              <StatusIcon status={order.status} />
              <span>{statusMeta.label}</span>
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-1.5 tabular-nums">
            Placed {formatDate(order.createdAt)} · Destination: {order.shippingCity} ·{' '}
            {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card'}
            {order.trackingCode ? ` · Tracking ${order.trackingCode}` : ''}
          </p>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-6">
          <div className="text-left md:text-right">
            <p className="text-xs text-stone-500">Order Total</p>
            <p className="text-base font-semibold text-[#141413] tabular-nums">
              {formatPrice(order.totalCents)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-4 py-2 border border-stone-300 text-xs font-medium text-[#141413] hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {expanded ? 'Hide Details' : 'Track & Receipt'}
          </button>
        </div>
      </div>

      {!isCancelled && (
        <div className="py-5 border-b border-stone-200">
          <div className="grid grid-cols-4 gap-2">
            {PROGRESS_STEPS.map((step, idx) => {
              const reached = activeStepIndex >= idx;
              return (
                <div key={step.key} className="space-y-2">
                  <div
                    className={`h-1.5 transition-colors ${
                      reached ? 'bg-[#1E40AF]' : 'bg-stone-200'
                    }`}
                  />
                  <p
                    className={`text-xs ${
                      reached ? 'font-semibold text-[#141413]' : 'text-stone-400'
                    }`}
                  >
                    {step.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {expanded && (
        <div className="pt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Items Ordered
            </h4>
            <div className="divide-y divide-stone-100 border border-stone-200">
              {order.items.map((item) => (
                <div key={item.id} className="p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-10 bg-[#EFEFEA] shrink-0 overflow-hidden">
                      <ProductImage
                        src={item.productImage}
                        alt={item.productName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#141413] truncate">
                        {item.productName}
                      </p>
                      <p className="text-xs text-stone-500 font-mono tabular-nums">
                        {item.productSku} · Qty {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-medium text-[#141413] tabular-nums shrink-0">
                    {formatPrice(item.unitPriceCents * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Fulfillment Timeline
            </h4>
            <div className="space-y-4 border border-stone-200 p-4 bg-[#F7F7F5]">
              {order.events.map((evt) => (
                <div key={evt.id} className="flex items-start gap-3">
                  <StatusIcon status={evt.status} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-[#141413]">{evt.title}</p>
                      <span className="text-xs text-stone-500 tabular-nums shrink-0">
                        {formatDateTime(evt.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
                      {evt.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

export function OrdersView({ highlightedOrderNumber, onOpenAdmin }: OrdersViewProps) {
  const { dbUser, firebaseUser, signInWithGoogle, logout, authFetch } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Public tracking lookup state
  const [lookupOrderNumber, setLookupOrderNumber] = useState(highlightedOrderNumber || '');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<Order | null>(null);

  const loadMyOrders = useCallback(async () => {
    if (!firebaseUser) {
      setOrders([]);
      return;
    }
    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const res = await authFetch('/api/orders/mine');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load orders.');
      }
      setOrders(data.orders || []);
    } catch (err: unknown) {
      setOrdersError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoadingOrders(false);
    }
  }, [firebaseUser, authFetch]);

  useEffect(() => {
    loadMyOrders();
  }, [loadMyOrders]);

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    setLookupLoading(true);
    try {
      const params = new URLSearchParams({
        orderNumber: lookupOrderNumber.trim(),
        email: lookupEmail.trim(),
      });
      const res = await fetch(`/api/orders/track?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Order not found.');
      }
      setLookupResult(data.order);
    } catch (err: unknown) {
      setLookupError(err instanceof Error ? err.message : 'Unable to find order.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-6 py-12 space-y-12">
      {/* Account Session Banner */}
      <div className="bg-white border border-stone-200 p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        {dbUser ? (
          <>
            <div>
              <p className="text-xs uppercase tracking-wider text-stone-500">
                Signed-In Account · {dbUser.role === 'admin' ? 'Administrator' : 'Customer'}
              </p>
              <h1 className="font-editorial text-3xl font-semibold text-[#141413] mt-1">
                {dbUser.name || dbUser.email}
              </h1>
              <p className="text-sm text-stone-600 mt-0.5">{dbUser.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {dbUser.role === 'admin' && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="px-4 py-2.5 bg-[#141413] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Open Admin Studio
                </button>
              )}
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div>
              <p className="text-xs uppercase tracking-wider text-stone-500">Account &amp; Orders</p>
              <h1 className="font-editorial text-3xl font-semibold text-[#141413] mt-1">
                Sign in to view your orders
              </h1>
              <p className="text-sm text-stone-600 mt-1">
                Access order history, live shipment milestones, and saved bag items.
              </p>
            </div>
            <button
              type="button"
              onClick={signInWithGoogle}
              className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign in with Google
            </button>
          </>
        )}
      </div>

      {/* Order Tracking Verification Lookup */}
      <div className="bg-white border border-stone-200 p-6 md:p-8">
        <h2 className="font-editorial text-2xl font-semibold text-[#141413]">
          Track an Order by Reference
        </h2>
        <p className="text-sm text-stone-600 mt-1">
          Enter your order number and checkout email to verify live fulfillment progress.
        </p>

        <form
          onSubmit={handleTrackLookup}
          className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <input
            type="text"
            required
            value={lookupOrderNumber}
            onChange={(e) => setLookupOrderNumber(e.target.value)}
            placeholder="Order Number (e.g. VSP-4081234)"
            className="sm:col-span-5 h-11 px-3 border border-stone-300 text-sm font-mono text-[#141413] focus:outline-none focus:border-[#1E40AF]"
          />
          <input
            type="email"
            required
            value={lookupEmail}
            onChange={(e) => setLookupEmail(e.target.value)}
            placeholder="Checkout Email Address"
            className="sm:col-span-5 h-11 px-3 border border-stone-300 text-sm text-[#141413] focus:outline-none focus:border-[#1E40AF]"
          />
          <button
            type="submit"
            disabled={lookupLoading}
            className="sm:col-span-2 h-11 px-4 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{lookupLoading ? 'Checking' : 'Track'}</span>
          </button>
        </form>

        {lookupError && (
          <p className="mt-4 text-sm text-red-700">{lookupError}</p>
        )}

        {lookupResult && (
          <div className="mt-6">
            <OrderCard order={lookupResult} defaultExpanded />
          </div>
        )}
      </div>

      {/* Signed-In User Order History */}
      {firebaseUser && (
        <div className="space-y-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-editorial text-2xl font-semibold text-[#141413]">
              Your Order History
            </h2>
            <span className="text-xs text-stone-500 tabular-nums">
              {orders.length} {orders.length === 1 ? 'order' : 'orders'}
            </span>
          </div>

          {loadingOrders ? (
            <div className="bg-white border border-stone-200 p-10 text-center text-sm text-stone-500">
              Loading your orders...
            </div>
          ) : ordersError ? (
            <div className="bg-white border border-red-200 p-6 text-sm text-red-700">
              {ordersError}
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-stone-200 p-10 text-center">
              <p className="font-editorial text-xl text-stone-800">No orders placed yet</p>
              <p className="text-sm text-stone-500 mt-1">
                Once you complete checkout, your itemized receipts and tracking updates will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {orders.map((order, idx) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  defaultExpanded={
                    idx === 0 || order.orderNumber === highlightedOrderNumber
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
