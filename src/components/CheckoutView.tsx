import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, CreditCard, Lock, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { CartItem, Order } from '../types.ts';
import {
  FLAT_SHIPPING_CENTS,
  FREE_SHIPPING_THRESHOLD_CENTS,
  formatPrice,
} from '../lib/format.ts';
import { ProductImage } from './ProductImage.tsx';

interface CheckoutViewProps {
  items: CartItem[];
  onBackToStore: () => void;
  onOrderCompleted: (order: Order) => void;
}

export function CheckoutView({
  items,
  onBackToStore,
  onOrderCompleted,
}: CheckoutViewProps) {
  const { dbUser, firebaseUser, signInWithGoogle, authFetch } = useAuth();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingPostalCode, setShippingPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cod'>('card');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (dbUser) {
      setCustomerName((prev) => prev || dbUser.name || '');
      setCustomerEmail((prev) => prev || dbUser.email || '');
    } else if (firebaseUser) {
      setCustomerName((prev) => prev || firebaseUser.displayName || '');
      setCustomerEmail((prev) => prev || firebaseUser.email || '');
    }
  }, [dbUser, firebaseUser]);

  const subtotalCents = items.reduce(
    (sum, item) => sum + item.product.priceCents * item.quantity,
    0
  );
  const shippingCents =
    items.length === 0
      ? 0
      : subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS
        ? 0
        : FLAT_SHIPPING_CENTS;
  const totalCents = subtotalCents + shippingCents;

  if (placedOrder) {
    return (
      <section className="max-w-3xl mx-auto px-6 py-12">
        <div className="bg-white border border-stone-200 p-8 md:p-10">
          <div className="flex items-start gap-4 pb-6 border-b border-stone-200">
            <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs tracking-wider uppercase text-stone-500">
                Order Receipt
              </p>
              <h1 className="font-editorial text-3xl font-semibold text-[#141413] mt-1">
                Order {placedOrder.orderNumber} Confirmed — Preparing Shipment
              </h1>
              <p className="text-sm text-stone-600 mt-2">
                Tracking reference{' '}
                <span className="font-mono text-stone-900 font-medium">
                  {placedOrder.trackingCode}
                </span>{' '}
                has been assigned to your shipment.
              </p>
            </div>
          </div>

          <div className="py-6 border-b border-stone-200 space-y-4">
            {placedOrder.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-14 h-12 bg-[#EFEFEA] shrink-0 overflow-hidden">
                    <ProductImage
                      src={item.productImage}
                      alt={item.productName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-[#141413] truncate">{item.productName}</p>
                    <p className="text-xs text-stone-500 tabular-nums">
                      Qty {item.quantity} · {formatPrice(item.unitPriceCents)}
                    </p>
                  </div>
                </div>
                <span className="font-medium text-[#141413] tabular-nums">
                  {formatPrice(item.unitPriceCents * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="py-6 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm border-b border-stone-200">
            <div>
              <p className="text-xs uppercase tracking-wider text-stone-500">Delivery To</p>
              <p className="font-medium text-[#141413] mt-1">{placedOrder.customerName}</p>
              <p className="text-stone-600">{placedOrder.shippingAddress}</p>
              <p className="text-stone-600">
                {placedOrder.shippingCity}, {placedOrder.shippingPostalCode}
              </p>
              <p className="text-stone-600 mt-1">{placedOrder.customerPhone}</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-wider text-stone-500">Summary</p>
              <div className="flex justify-between text-stone-600">
                <span>Payment Method</span>
                <span>{placedOrder.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card'}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatPrice(placedOrder.subtotalCents)}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>Shipping</span>
                <span className="tabular-nums">
                  {placedOrder.shippingCents === 0
                    ? 'Complimentary'
                    : formatPrice(placedOrder.shippingCents)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-[#141413] pt-2 border-t border-stone-200">
                <span>Total</span>
                <span className="tabular-nums">{formatPrice(placedOrder.totalCents)}</span>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onOrderCompleted(placedOrder)}
              className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer"
            >
              Track Order Progress
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="px-5 py-2.5 border border-stone-300 text-stone-800 text-sm font-medium hover:bg-stone-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!firebaseUser) {
      setError('Please sign in with Google before placing your order.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          shippingCity,
          shippingPostalCode,
          paymentMethod,
          notes,
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to place order.');
      }
      setPlacedOrder(data.order);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-6 py-10">
      <button
        type="button"
        onClick={onBackToStore}
        className="inline-flex items-center gap-2 text-sm text-stone-600 hover:text-[#141413] transition-colors mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Return to Catalog</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 bg-white border border-stone-200 p-6 md:p-8">
          <h1 className="font-editorial text-3xl font-semibold text-[#141413]">
            Checkout
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Complete your delivery details and choose your preferred payment method.
          </p>

          {!firebaseUser && (
            <div className="mt-6 p-5 bg-[#F7F7F5] border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#141413]">
                  Sign in required to place order
                </p>
                <p className="text-xs text-stone-600 mt-0.5">
                  Sign in with Google to save your bag and track your shipment live.
                </p>
              </div>
              <button
                type="button"
                onClick={signInWithGoogle}
                className="px-4 py-2.5 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          )}

          {error && (
            <div className="mt-6 p-4 border border-red-200 bg-red-50 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-500 mb-4 font-sans">
                01. Recipient &amp; Contact Verification
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Elena Rostova"
                    className="w-full h-11 px-3 border border-stone-300 bg-white text-sm text-[#141413] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-11 px-3 border border-stone-300 bg-white text-sm text-[#141413] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Phone Number (for courier delivery confirmation)
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+1 (555) 234-8910"
                    className="w-full h-11 px-3 border border-stone-300 bg-white text-sm text-[#141413] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-500 mb-4 font-sans">
                02. Shipping Destination
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Street Address
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="428 Mercer Street, Apt 4B"
                    className="w-full h-11 px-3 border border-stone-300 bg-white text-sm text-[#141413] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    placeholder="New York"
                    className="w-full h-11 px-3 border border-stone-300 bg-white text-sm text-[#141413] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Postal Code
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingPostalCode}
                    onChange={(e) => setShippingPostalCode(e.target.value)}
                    placeholder="10013"
                    className="w-full h-11 px-3 border border-stone-300 bg-white text-sm text-[#141413] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Delivery Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Building concierge or gate access notes"
                    className="w-full h-11 px-3 border border-stone-300 bg-white text-sm text-[#141413] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-500 mb-4 font-sans">
                03. Payment Method
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`p-4 border text-left transition-colors cursor-pointer ${
                    paymentMethod === 'card'
                      ? 'border-[#1E40AF] bg-[#1E40AF]/5'
                      : 'border-stone-300 bg-white hover:border-stone-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#141413]">
                      Credit / Debit Card
                    </span>
                    <CreditCard className="w-4 h-4 text-stone-600" />
                  </div>
                  <p className="text-xs text-stone-600 mt-1">
                    Instant confirmation and insured dispatch.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`p-4 border text-left transition-colors cursor-pointer ${
                    paymentMethod === 'cod'
                      ? 'border-[#1E40AF] bg-[#1E40AF]/5'
                      : 'border-stone-300 bg-white hover:border-stone-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#141413]">
                      Cash on Delivery (COD)
                    </span>
                    <Truck className="w-4 h-4 text-stone-600" />
                  </div>
                  <p className="text-xs text-stone-600 mt-1">
                    Pay <span className="tabular-nums font-medium">{formatPrice(totalCents)}</span> upon arrival.
                  </p>
                </button>
              </div>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={submitting || items.length === 0 || !firebaseUser}
                className="w-full h-12 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors disabled:bg-stone-300 disabled:text-stone-500 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Confirming Order...'
                    : `Place Order · ${formatPrice(totalCents)}`}
                </span>
              </button>
            </div>
          </form>
        </div>

        <aside className="lg:col-span-5 bg-white border border-stone-200 p-6 md:p-8 lg:sticky lg:top-8">
          <h2 className="font-editorial text-2xl font-semibold text-[#141413] pb-4 border-b border-stone-200">
            Order Summary
          </h2>

          <div className="divide-y divide-stone-200 my-4">
            {items.map((item) => (
              <div key={item.productId} className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-16 h-14 bg-[#EFEFEA] shrink-0 overflow-hidden">
                    <ProductImage
                      src={item.product.imageUrl}
                      alt={item.product.name}
                      category={item.product.category}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#141413] truncate">
                      {item.product.name}
                    </p>
                    <p className="text-xs text-stone-500 tabular-nums">
                      Qty {item.quantity} · {formatPrice(item.product.priceCents)}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-[#141413] tabular-nums shrink-0">
                  {formatPrice(item.product.priceCents * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-stone-200 space-y-2.5 text-sm">
            <div className="flex justify-between text-stone-600">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatPrice(subtotalCents)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Insured Shipping</span>
              <span className="tabular-nums">
                {shippingCents === 0 ? 'Complimentary' : formatPrice(shippingCents)}
              </span>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#141413] pt-3 border-t border-stone-200">
              <span>Total Due</span>
              <span className="tabular-nums">{formatPrice(totalCents)}</span>
            </div>
          </div>

          <p className="text-xs text-stone-500 mt-5 leading-relaxed">
            Complimentary studio shipping applies automatically on orders over $250. Inventory is reserved atomically at checkout.
          </p>
        </aside>
      </div>
    </section>
  );
}
