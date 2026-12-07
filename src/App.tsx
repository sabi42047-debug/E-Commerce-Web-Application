import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ActiveView, CartItem, Order, Product } from './types.ts';
import { formatPrice } from './lib/format.ts';
import { ProductImage } from './components/ProductImage.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutView } from './components/CheckoutView.tsx';
import { OrdersView } from './components/OrdersView.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';

const CATEGORIES = ['All', 'Lighting', 'Tableware', 'Furniture', 'Objects', 'Textiles'];

function StorefrontApp() {
  const { dbUser, firebaseUser, signInWithGoogle, authFetch, authError } = useAuth();

  const [view, setView] = useState<ActiveView>('storefront');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [recentlyAddedId, setRecentlyAddedId] = useState<number | null>(null);
  const [highlightedOrderNumber, setHighlightedOrderNumber] = useState<string | null>(null);

  const guestCartRef = useRef<CartItem[]>([]);
  guestCartRef.current = cartItems;

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    setProductsError(null);
    try {
      const res = await fetch('/api/products');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load catalog.');
      }
      setProducts(data.products || []);
    } catch (err: unknown) {
      setProductsError(err instanceof Error ? err.message : 'Unable to load catalog.');
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Sync guest bag to PostgreSQL when signing in
  useEffect(() => {
    let active = true;
    const syncBag = async () => {
      if (!firebaseUser) return;
      try {
        const guestItems = guestCartRef.current;
        if (guestItems.length > 0) {
          const res = await authFetch('/api/cart/sync', {
            method: 'POST',
            body: JSON.stringify({
              items: guestItems.map((i) => ({
                productId: i.productId,
                quantity: i.quantity,
              })),
            }),
          });
          if (res.ok && active) {
            const data = await res.json();
            setCartItems(data.items || []);
            return;
          }
        }
        const res = await authFetch('/api/cart');
        if (res.ok && active) {
          const data = await res.json();
          setCartItems(data.items || []);
        }
      } catch {
        // Keep local cart intact if offline
      }
    };
    syncBag();
    return () => {
      active = false;
    };
  }, [firebaseUser, authFetch]);

  const handleAddToBag = async (product: Product, quantity = 1) => {
    if (product.stock <= 0) return;

    const existing = cartItems.find((i) => i.productId === product.id);
    const nextQty = Math.min(product.stock, (existing?.quantity ?? 0) + quantity);

    setCartItems((prev) => {
      const exists = prev.find((i) => i.productId === product.id);
      if (exists) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: nextQty, product } : i
        );
      }
      return [...prev, { productId: product.id, quantity: nextQty, product }];
    });

    setRecentlyAddedId(product.id);
    setTimeout(() => setRecentlyAddedId((curr) => (curr === product.id ? null : curr)), 1100);

    if (firebaseUser) {
      try {
        const res = await authFetch('/api/cart/items', {
          method: 'PUT',
          body: JSON.stringify({ productId: product.id, quantity: nextQty }),
        });
        if (res.ok) {
          const data = await res.json();
          setCartItems(data.items || []);
        }
      } catch {
        // Optimistic update remains
      }
    }
  };

  const handleUpdateCartQuantity = async (productId: number, quantity: number) => {
    setCartItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((i) => i.productId !== productId);
      }
      return prev.map((i) =>
        i.productId === productId
          ? { ...i, quantity: Math.min(i.product.stock, quantity) }
          : i
      );
    });

    if (firebaseUser) {
      try {
        const res = await authFetch('/api/cart/items', {
          method: 'PUT',
          body: JSON.stringify({ productId, quantity: Math.max(0, quantity) }),
        });
        if (res.ok) {
          const data = await res.json();
          setCartItems(data.items || []);
        }
      } catch {
        // Optimistic update remains
      }
    }
  };

  const handleOrderCompleted = (order: Order) => {
    setCartItems([]);
    setHighlightedOrderNumber(order.orderNumber);
    fetchProducts();
    setView('orders');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = selectedCategory === 'All' || p.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.materials.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, searchQuery]);

  const heroProduct = useMemo(
    () => products.find((p) => p.featured) || products[0] || null,
    [products]
  );

  const totalBagCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  const navigateTo = (target: ActiveView, anchorId?: string) => {
    setView(target);
    setMobileMenuOpen(false);
    if (anchorId) {
      setTimeout(() => {
        document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#141413]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#F7F7F5]/95 backdrop-blur-sm border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('storefront')}
            className="font-editorial text-2xl font-semibold tracking-tight text-[#141413] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Vespera Studio
          </button>

          {/* Zone 2: 4-5 Concise Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600">
            <button
              type="button"
              onClick={() => navigateTo('storefront', 'catalog')}
              className={`hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'storefront' ? 'text-[#141413]' : ''
              }`}
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => navigateTo('orders')}
              className={`hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'orders' ? 'text-[#141413]' : ''
              }`}
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => navigateTo('storefront', 'atelier')}
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Atelier
            </button>
            {dbUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className={`hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'admin' ? 'text-[#1E40AF] font-semibold' : ''
                }`}
              >
                Admin
              </button>
            )}
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => navigateTo('orders')}
                className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Account
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Bag ({totalBagCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden w-9 h-9 flex items-center justify-center border border-stone-300 text-stone-700 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-stone-200 bg-white px-6 py-4 flex flex-col gap-3 text-sm font-medium text-stone-700">
            <button
              type="button"
              onClick={() => navigateTo('storefront', 'catalog')}
              className="text-left py-1.5"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => navigateTo('orders')}
              className="text-left py-1.5"
            >
              Orders &amp; Tracking
            </button>
            <button
              type="button"
              onClick={() => navigateTo('storefront', 'atelier')}
              className="text-left py-1.5"
            >
              Atelier
            </button>
            {dbUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="text-left py-1.5 text-[#1E40AF]"
              >
                Admin Studio
              </button>
            )}
            {!firebaseUser && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  signInWithGoogle();
                }}
                className="text-left py-1.5 text-[#141413]"
              >
                Sign In with Google
              </button>
            )}
          </div>
        )}
      </header>

      {authError && (
        <div className="bg-red-50 border-b border-red-200 px-6 py-2.5 text-xs text-red-800 text-center">
          {authError}
        </div>
      )}

      <main className="flex-1">
        {view === 'checkout' && (
          <CheckoutView
            items={cartItems}
            onBackToStore={() => navigateTo('storefront', 'catalog')}
            onOrderCompleted={handleOrderCompleted}
          />
        )}

        {view === 'orders' && (
          <OrdersView
            highlightedOrderNumber={highlightedOrderNumber}
            onOpenAdmin={() => navigateTo('admin')}
          />
        )}

        {view === 'admin' && <AdminDashboard onCatalogMutated={fetchProducts} />}

        {view === 'storefront' && (
          <>
            {/* Section 1: Balanced Split-Screen Storefront Hero */}
            <section className="max-w-7xl mx-auto px-6 pt-8 pb-14 md:pt-12 md:pb-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center py-4 lg:py-8">
                  <p className="text-xs tracking-wider uppercase text-stone-500">
                    Architectural Living · Collection 2026
                  </p>
                  <h1 className="font-editorial text-[clamp(2.5rem,4.4vw,3.85rem)] font-semibold text-[#141413] leading-[1.06] mt-3 max-w-xl">
                    Quiet Objects Shaped in Stone, Timber &amp; Metal
                  </h1>
                  <p className="text-base text-stone-600 leading-relaxed mt-5 max-w-[52ch]">
                    Small-batch lighting, smoked oak furniture, and raw stoneware engineered for everyday permanence. Direct from our studio with live inventory and insured courier tracking.
                  </p>
                  <div className="flex flex-wrap items-center gap-5 mt-8">
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById('catalog')
                          ?.scrollIntoView({ behavior: 'smooth' })
                      }
                      className="inline-flex items-center gap-2.5 px-6 py-3 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Explore Collection</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('orders')}
                      className="text-sm font-medium text-stone-700 hover:text-[#141413] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Track an Order
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  {heroProduct ? (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedProduct(heroProduct)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedProduct(heroProduct);
                        }
                      }}
                      className="group h-full bg-white border border-stone-200 overflow-hidden flex flex-col cursor-pointer"
                    >
                      <div className="relative aspect-[4/3] lg:flex-1 bg-[#EFEFEA] overflow-hidden">
                        <ProductImage
                          src={heroProduct.imageUrl}
                          alt={heroProduct.name}
                          category={heroProduct.category}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      </div>
                      <div className="px-5 py-4 border-t border-stone-200 flex items-center justify-between gap-4 bg-white">
                        <div className="min-w-0">
                          <p className="text-xs uppercase tracking-wider text-stone-500">
                            Featured Release · {heroProduct.category}
                          </p>
                          <p className="text-sm font-semibold text-[#141413] truncate mt-0.5">
                            {heroProduct.name}
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-[#141413] tabular-nums shrink-0">
                          {formatPrice(heroProduct.priceCents)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="aspect-[4/3] bg-[#ECECE8] border border-stone-200 animate-pulse" />
                  )}
                </div>
              </div>
            </section>

            {/* Section 2: Filter Workspace & 3-Column Product Catalog */}
            <section id="catalog" className="max-w-7xl mx-auto px-6 py-12 border-t border-stone-200">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 mb-10">
                <div>
                  <h2 className="font-editorial text-3xl font-semibold text-[#141413]">
                    Curated Catalog
                  </h2>
                  <p className="text-sm text-stone-600 mt-1">
                    {filteredProducts.length} studio pieces available for immediate dispatch
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex items-center gap-1 p-1 bg-[#ECECE8] overflow-x-auto">
                    {CATEGORIES.map((category) => (
                      <button
                        key={category}
                        type="button"
                        onClick={() => setSelectedCategory(category)}
                        className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedCategory === category
                            ? 'bg-white text-[#141413] shadow-sm'
                            : 'text-stone-600 hover:text-[#141413]'
                        }`}
                      >
                        {category}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search pieces or SKU..."
                      aria-label="Search products"
                      className="w-full sm:w-56 h-9 pl-8 pr-3 bg-white border border-stone-300 text-xs text-[#141413] placeholder:text-stone-400 focus:outline-none focus:border-[#1E40AF]"
                    />
                  </div>
                </div>
              </div>

              {loadingProducts ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="bg-white border border-stone-200">
                      <div className="aspect-[4/3] bg-[#ECECE8] animate-pulse" />
                      <div className="p-5 space-y-2">
                        <div className="h-3 w-24 bg-stone-200 animate-pulse" />
                        <div className="h-5 w-48 bg-stone-200 animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : productsError ? (
                <div className="bg-white border border-red-200 p-8 text-center">
                  <p className="text-sm text-red-700">{productsError}</p>
                  <button
                    type="button"
                    onClick={fetchProducts}
                    className="mt-4 px-4 py-2 bg-[#141413] text-white text-xs font-medium cursor-pointer"
                  >
                    Retry Loading Catalog
                  </button>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="bg-white border border-stone-200 p-12 text-center">
                  <p className="font-editorial text-2xl text-stone-800">
                    No matching pieces found
                  </p>
                  <p className="text-sm text-stone-500 mt-1">
                    Try clearing your search filter or selecting another material category.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setSearchQuery('');
                    }}
                    className="mt-5 px-4 py-2 border border-stone-300 text-xs font-medium text-[#141413] hover:bg-stone-50 cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {filteredProducts.map((product) => {
                    const outOfStock = product.stock <= 0;
                    const justAdded = recentlyAddedId === product.id;

                    return (
                      <article
                        key={product.id}
                        className="group bg-white border border-stone-200 flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="aspect-[4/3] w-full bg-[#EFEFEA] overflow-hidden text-left cursor-pointer"
                        >
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            category={product.category}
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          />
                        </button>

                        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div>
                            <div className="flex items-center justify-between gap-2 text-xs uppercase tracking-wider text-stone-500">
                              <span>
                                {product.category} ·{' '}
                                <span className="font-mono tabular-nums">{product.sku}</span>
                              </span>
                              <span
                                className={
                                  outOfStock
                                    ? 'text-red-700 font-medium normal-case'
                                    : product.stock <= 5
                                      ? 'text-amber-800 font-medium normal-case'
                                      : 'text-stone-500 normal-case'
                                }
                              >
                                {outOfStock
                                  ? 'Sold Out'
                                  : product.stock <= 5
                                    ? `${product.stock} left`
                                    : 'In Stock'}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => setSelectedProduct(product)}
                              className="text-left mt-1.5 block w-full cursor-pointer"
                            >
                              <h3 className="text-base font-semibold text-[#141413] group-hover:text-[#1E40AF] transition-colors">
                                {product.name}
                              </h3>
                            </button>
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-stone-100">
                            <span className="text-[15px] font-semibold text-[#141413] tabular-nums">
                              {formatPrice(product.priceCents)}
                            </span>

                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => handleAddToBag(product, 1)}
                              className="px-3.5 py-1.5 border border-stone-300 bg-white text-xs font-medium text-[#141413] hover:bg-[#141413] hover:text-white hover:border-[#141413] transition-colors disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
                            >
                              {justAdded ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Added</span>
                                </>
                              ) : outOfStock ? (
                                <span>Unavailable</span>
                              ) : (
                                <span>Add to Bag</span>
                              )}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 3: Studio Craftsmanship & Fulfillment */}
            <section id="atelier" className="max-w-7xl mx-auto px-6 py-16 border-t border-stone-200">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                <div>
                  <p className="text-xs uppercase tracking-wider text-stone-500">
                    01. Material Integrity
                  </p>
                  <h3 className="font-editorial text-2xl font-semibold text-[#141413] mt-2">
                    Honest Mineral &amp; Timber Craft
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed mt-3">
                    Every lamp, vessel, and chair is produced in limited numbered batches from Roman travertine, smoked European oak, and high-fired iron stoneware.
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-stone-500">
                    02. Insured Dispatch
                  </p>
                  <h3 className="font-editorial text-2xl font-semibold text-[#141413] mt-2">
                    Live Order Milestone Tracking
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed mt-3">
                    Orders over $250 ship complimentary in custom-fitted recyclable crating. Follow every stage from studio inspection to final courier delivery.
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-stone-500">
                    03. Flexible Settlement
                  </p>
                  <h3 className="font-editorial text-2xl font-semibold text-[#141413] mt-2">
                    Card &amp; Cash on Delivery
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed mt-3">
                    Settle securely at checkout by card or choose verified Cash on Delivery with direct phone confirmation upon courier dispatch.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-stone-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-500">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#141413]">Vespera Studio</span>
            <span aria-hidden="true">·</span>
            <span>Architectural Objects &amp; Living</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigateTo('storefront', 'catalog')}
              className="hover:text-[#141413] cursor-pointer"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => navigateTo('orders')}
              className="hover:text-[#141413] cursor-pointer"
            >
              Track Order
            </button>
            {dbUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="hover:text-[#141413] cursor-pointer"
              >
                Admin Studio
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={handleAddToBag}
      />

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onProceedToCheckout={() => {
          setCartOpen(false);
          navigateTo('checkout');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StorefrontApp />
    </AuthProvider>
  );
}
