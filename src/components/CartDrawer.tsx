import { Minus, Plus, Trash2, X, ArrowRight } from 'lucide-react';
import { CartItem } from '../types.ts';
import {
  FLAT_SHIPPING_CENTS,
  FREE_SHIPPING_THRESHOLD_CENTS,
  formatPrice,
} from '../lib/format.ts';
import { ProductImage } from './ProductImage.tsx';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: number, quantity: number) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotalCents = items.reduce(
    (sum, item) => sum + item.product.priceCents * item.quantity,
    0
  );
  const qualifiesForFreeShipping = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS;
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - subtotalCents);
  const shippingCents = items.length === 0 ? 0 : qualifiesForFreeShipping ? 0 : FLAT_SHIPPING_CENTS;
  const totalCents = subtotalCents + shippingCents;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-stone-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-stone-200">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#141413]">
              Shopping Bag
            </h2>
            <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
              {items.reduce((acc, i) => acc + i.quantity, 0)} items selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="w-10 h-10 flex items-center justify-center text-stone-600 hover:text-stone-950 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#F7F7F5] border-b border-stone-200 text-xs text-stone-700">
            {qualifiesForFreeShipping ? (
              <span>Complimentary insured studio shipping unlocked.</span>
            ) : (
              <span>
                Add <strong className="font-semibold tabular-nums">{formatPrice(remainingForFree)}</strong> more for complimentary insured shipping.
              </span>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5 divide-y divide-stone-200">
          {items.length === 0 ? (
            <div className="py-20 text-center">
              <p className="font-editorial text-xl text-stone-800">Your bag is empty</p>
              <p className="text-sm text-stone-500 mt-2 max-w-[28ch] mx-auto">
                Explore the collection to add lighting, tableware, or furniture pieces.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 px-5 py-2.5 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                Browse Collection
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.productId} className="py-5 first:pt-0 flex gap-4">
                <div className="w-24 h-20 bg-[#EFEFEA] shrink-0 overflow-hidden">
                  <ProductImage
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    category={item.product.category}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#141413] truncate">
                        {item.product.name}
                      </p>
                      <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
                        {item.product.category} · {formatPrice(item.product.priceCents)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(item.productId, 0)}
                      aria-label={`Remove ${item.product.name}`}
                      className="text-stone-400 hover:text-red-700 p-1 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-stone-300 h-8">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.productId, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-full flex items-center justify-center text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center text-xs font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuantity(
                            item.productId,
                            Math.min(item.product.stock, item.quantity + 1)
                          )
                        }
                        disabled={item.quantity >= item.product.stock}
                        aria-label="Increase quantity"
                        className="w-7 h-full flex items-center justify-center text-stone-700 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="text-sm font-semibold text-[#141413] tabular-nums">
                      {formatPrice(item.product.priceCents * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-stone-200 bg-[#F7F7F5] space-y-4">
            <div className="space-y-2 text-sm">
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
              <div className="flex justify-between text-base font-semibold text-[#141413] pt-2 border-t border-stone-200">
                <span>Estimated Total</span>
                <span className="tabular-nums">{formatPrice(totalCents)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full h-11 px-6 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
