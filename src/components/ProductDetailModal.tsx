import { useState } from 'react';
import { Minus, Plus, X, Check } from 'lucide-react';
import { Product } from '../types.ts';
import { formatPrice } from '../lib/format.ts';
import { ProductImage } from './ProductImage.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToBag: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({ product, onClose, onAddToBag }: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  if (!product) return null;

  const outOfStock = product.stock <= 0;

  const handleAdd = () => {
    if (outOfStock) return;
    onAddToBag(product, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-white border border-stone-200 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 w-10 h-10 flex items-center justify-center bg-white/90 border border-stone-200 text-stone-700 hover:text-stone-950 hover:bg-stone-50 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 items-stretch">
          <div className="bg-[#EFEFEA] aspect-[4/3] md:aspect-auto md:min-h-[460px]">
            <ProductImage
              src={product.imageUrl}
              alt={product.name}
              category={product.category}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="p-6 md:p-10 flex flex-col justify-between gap-8">
            <div>
              <div className="flex items-center gap-2 text-xs tracking-wider uppercase text-stone-500">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{product.sku}</span>
              </div>

              <h2
                id="pdp-title"
                className="font-editorial text-3xl font-semibold text-[#141413] mt-2 leading-tight"
              >
                {product.name}
              </h2>

              <div className="flex items-baseline justify-between mt-4 pb-5 border-b border-stone-200">
                <span className="text-xl font-semibold text-[#141413] tabular-nums">
                  {formatPrice(product.priceCents)}
                </span>
                <span
                  className={`text-xs font-medium ${
                    outOfStock
                      ? 'text-red-700'
                      : product.stock <= 5
                        ? 'text-amber-800'
                        : 'text-stone-600'
                  }`}
                >
                  {outOfStock
                    ? 'Currently Sold Out'
                    : product.stock <= 5
                      ? `Low Stock · ${product.stock} remaining`
                      : `In Stock · ${product.stock} available`}
                </span>
              </div>

              <p className="text-sm text-stone-600 leading-relaxed mt-5">
                {product.description}
              </p>

              <dl className="mt-6 space-y-3 text-sm border-t border-stone-200 pt-5">
                <div className="flex justify-between gap-4">
                  <dt className="text-stone-500 shrink-0">Materials</dt>
                  <dd className="text-stone-900 text-right">{product.materials}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-stone-500 shrink-0">Dimensions</dt>
                  <dd className="text-stone-900 text-right tabular-nums">{product.dimensions}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-stone-500 shrink-0">Dispatch</dt>
                  <dd className="text-stone-900 text-right">Ships within 24 hours · Insured</dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-4 border-t border-stone-200">
              <div className="flex items-center justify-between border border-stone-300 bg-white px-2 h-11 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={outOfStock || quantity <= 1}
                  aria-label="Decrease quantity"
                  className="w-8 h-8 flex items-center justify-center text-stone-700 hover:text-stone-950 disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  disabled={outOfStock || quantity >= product.stock}
                  aria-label="Increase quantity"
                  className="w-8 h-8 flex items-center justify-center text-stone-700 hover:text-stone-950 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={handleAdd}
                className="flex-1 h-11 px-6 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors disabled:bg-stone-300 disabled:text-stone-500 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Added to Bag</span>
                  </>
                ) : outOfStock ? (
                  <span>Sold Out</span>
                ) : (
                  <span>
                    Add to Bag · {formatPrice(product.priceCents * quantity)}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
