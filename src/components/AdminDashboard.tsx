import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Shield, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { AppUser, Order, OrderStatus, Product } from '../types.ts';
import { formatDate, formatPrice, ORDER_STATUS_META } from '../lib/format.ts';
import { ProductImage } from './ProductImage.tsx';

interface AdminDashboardProps {
  onCatalogMutated: () => void;
}

type AdminTab = 'products' | 'orders' | 'users';

const CATEGORIES = ['Lighting', 'Tableware', 'Furniture', 'Objects', 'Textiles'];
const STUDIO_IMAGE_PRESETS = [
  {
    label: 'Travertine Lamp',
    url: '/src/assets/images/product_monolith_lamp_1796629708120.jpg',
  },
  {
    label: 'Stoneware Carafe',
    url: '/src/assets/images/product_stoneware_carafe_1796629708108.jpg',
  },
  {
    label: 'Oak Lounge Chair',
    url: '/src/assets/images/product_oak_chair_1796629707592.jpg',
  },
  {
    label: 'Anodized Clock',
    url: '/src/assets/images/product_anodized_clock_1796629708218.jpg',
  },
  {
    label: 'Flax Linen Throw',
    url: '/src/assets/images/product_linen_throw_1796629708512.jpg',
  },
  {
    label: 'Glass Vessel',
    url: '/src/assets/images/product_glass_vessel_1796629709104.jpg',
  },
];

interface ProductFormState {
  sku: string;
  name: string;
  category: string;
  priceDollars: string;
  stock: string;
  materials: string;
  dimensions: string;
  description: string;
  imageUrl: string;
  featured: boolean;
  active: boolean;
}

const EMPTY_FORM: ProductFormState = {
  sku: '',
  name: '',
  category: 'Objects',
  priceDollars: '180',
  stock: '10',
  materials: '',
  dimensions: '',
  description: '',
  imageUrl: STUDIO_IMAGE_PRESETS[0].url,
  featured: false,
  active: true,
};

export function AdminDashboard({ onCatalogMutated }: AdminDashboardProps) {
  const { dbUser, authFetch } = useAuth();
  const [tab, setTab] = useState<AdminTab>('products');

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Product modal state
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);

  // Order fulfillment modal state
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('preparing');
  const [nextTrackingCode, setNextTrackingCode] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!dbUser || dbUser.role !== 'admin') return;
    setLoading(true);
    setError(null);
    try {
      const [prodRes, ordRes, usrRes] = await Promise.all([
        authFetch('/api/admin/products'),
        authFetch('/api/admin/orders'),
        authFetch('/api/admin/users'),
      ]);
      const [prodData, ordData, usrData] = await Promise.all([
        prodRes.json(),
        ordRes.json(),
        usrRes.json(),
      ]);
      if (!prodRes.ok) throw new Error(prodData.error || 'Failed to load catalog.');
      if (!ordRes.ok) throw new Error(ordData.error || 'Failed to load orders.');
      if (!usrRes.ok) throw new Error(usrData.error || 'Failed to load users.');

      setProducts(prodData.products || []);
      setOrders(ordData.orders || []);
      setUsers(usrData.users || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load admin studio.');
    } finally {
      setLoading(false);
    }
  }, [dbUser, authFetch]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!dbUser || dbUser.role !== 'admin') {
    return (
      <section className="max-w-3xl mx-auto px-6 py-16">
        <div className="bg-white border border-stone-200 p-10 text-center">
          <Shield className="w-8 h-8 text-stone-400 mx-auto mb-3" />
          <h1 className="font-editorial text-2xl font-semibold text-[#141413]">
            Administrator Access Required
          </h1>
          <p className="text-sm text-stone-600 mt-2">
            Only accounts with the Administrator role can manage studio inventory and orders.
          </p>
        </div>
      </section>
    );
  }

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setShowProductModal(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      priceDollars: (product.priceCents / 100).toString(),
      stock: product.stock.toString(),
      materials: product.materials,
      dimensions: product.dimensions,
      description: product.description,
      imageUrl: product.imageUrl,
      featured: product.featured,
      active: product.active,
    });
    setShowProductModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setError(null);

    const priceCents = Math.round(Number(form.priceDollars) * 100);
    const stock = Number.parseInt(form.stock, 10);

    try {
      const payload = {
        sku: form.sku,
        name: form.name,
        category: form.category,
        priceCents,
        stock,
        materials: form.materials,
        dimensions: form.dimensions,
        description: form.description,
        imageUrl: form.imageUrl,
        featured: form.featured,
        active: form.active,
      };

      const res = editingProduct
        ? await authFetch(`/api/admin/products/${editingProduct.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await authFetch('/api/admin/products', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save product.');

      setShowProductModal(false);
      await loadAdminData();
      onCatalogMutated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setError(null);
    try {
      const res = await authFetch(`/api/admin/products/${product.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete product.');
      await loadAdminData();
      onCatalogMutated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to remove product.');
    }
  };

  const openOrderModal = (order: Order) => {
    setEditingOrder(order);
    setNextStatus(order.status);
    setNextTrackingCode(order.trackingCode || '');
    setStatusNote('');
  };

  const handleSaveOrderStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setSavingOrder(true);
    setError(null);
    try {
      const res = await authFetch(`/api/admin/orders/${editingOrder.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          trackingCode: nextTrackingCode,
          note: statusNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update order.');
      setEditingOrder(null);
      await loadAdminData();
      onCatalogMutated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update order.');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleToggleUserRole = async (target: AppUser) => {
    const role = target.role === 'admin' ? 'user' : 'admin';
    setError(null);
    try {
      const res = await authFetch(`/api/admin/users/${target.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update user role.');
      await loadAdminData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update user role.');
    }
  };

  const totalRevenueCents = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalCents, 0);
  const activeShipments = orders.filter(
    (o) => o.status === 'confirmed' || o.status === 'preparing' || o.status === 'shipped'
  ).length;
  const lowStockCount = products.filter((p) => p.active && p.stock <= 5).length;

  const filteredOrders =
    orderStatusFilter === 'all'
      ? orders
      : orders.filter((o) => o.status === orderStatusFilter);

  return (
    <section className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <p className="text-xs uppercase tracking-wider text-stone-500">
            Studio Operations · Administrator
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#141413] mt-1">
            Catalog &amp; Fulfillment Management
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#ECECE8] self-start">
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'products'
                ? 'bg-white text-[#141413] shadow-sm'
                : 'text-stone-600 hover:text-[#141413]'
            }`}
          >
            Products ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'orders'
                ? 'bg-white text-[#141413] shadow-sm'
                : 'text-stone-600 hover:text-[#141413]'
            }`}
          >
            Orders ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'users'
                ? 'bg-white text-[#141413] shadow-sm'
                : 'text-stone-600 hover:text-[#141413]'
            }`}
          >
            Accounts ({users.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-stone-200 p-5">
          <p className="text-xs text-stone-500 uppercase tracking-wider">Active SKUs</p>
          <p className="text-2xl font-semibold text-[#141413] mt-1 tabular-nums">
            {products.filter((p) => p.active).length}
          </p>
        </div>
        <div className="bg-white border border-stone-200 p-5">
          <p className="text-xs text-stone-500 uppercase tracking-wider">Gross Revenue</p>
          <p className="text-2xl font-semibold text-[#141413] mt-1 tabular-nums">
            {formatPrice(totalRevenueCents)}
          </p>
        </div>
        <div className="bg-white border border-stone-200 p-5">
          <p className="text-xs text-stone-500 uppercase tracking-wider">Open Fulfillment</p>
          <p className="text-2xl font-semibold text-[#141413] mt-1 tabular-nums">
            {activeShipments}
          </p>
        </div>
        <div className="bg-white border border-stone-200 p-5">
          <p className="text-xs text-stone-500 uppercase tracking-wider">Low Stock Alerts</p>
          <p className="text-2xl font-semibold text-[#141413] mt-1 tabular-nums">
            {lowStockCount}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 border border-red-200 bg-red-50 text-sm text-red-800">{error}</div>
      )}

      {loading ? (
        <div className="bg-white border border-stone-200 p-12 text-center text-sm text-stone-500">
          Loading studio records...
        </div>
      ) : tab === 'products' ? (
        <div className="bg-white border border-stone-200">
          <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-[#141413]">Product Inventory</h2>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-xs font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-[#F7F7F5] text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Piece</th>
                  <th className="py-3 px-4 font-medium">SKU</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium text-right">Price</th>
                  <th className="py-3 px-4 font-medium text-right">Stock</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-stone-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-10 bg-[#EFEFEA] shrink-0 overflow-hidden">
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            category={product.category}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="font-medium text-[#141413]">{product.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-stone-600 tabular-nums">
                      {product.sku}
                    </td>
                    <td className="py-3 px-4 text-stone-600">{product.category}</td>
                    <td className="py-3 px-4 text-right font-medium tabular-nums">
                      {formatPrice(product.priceCents)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <span
                        className={
                          product.stock <= 5 ? 'text-amber-800 font-semibold' : 'text-stone-800'
                        }
                      >
                        {product.stock}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {product.active ? 'Active' : 'Archived'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          aria-label={`Edit ${product.name}`}
                          className="p-2 text-stone-600 hover:text-[#1E40AF] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(product)}
                          aria-label={`Remove ${product.name}`}
                          className="p-2 text-stone-600 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'orders' ? (
        <div className="bg-white border border-stone-200">
          <div className="px-6 py-4 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#141413]">Studio Orders</h2>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setOrderStatusFilter(s)}
                  className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    orderStatusFilter === s
                      ? 'bg-[#141413] text-white'
                      : 'bg-[#F7F7F5] text-stone-600 hover:text-[#141413]'
                  }`}
                >
                  {s === 'all' ? 'All' : ORDER_STATUS_META[s]?.label || s}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-12 text-center text-sm text-stone-500">
              No orders match the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-[#F7F7F5] text-xs uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="py-3 px-4 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium">Destination</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                    <th className="py-3 px-4 font-medium text-right">Fulfillment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {filteredOrders.map((order) => {
                    const meta = ORDER_STATUS_META[order.status] || {
                      label: order.status,
                      textClass: 'text-stone-700',
                      borderClass: 'border-stone-300 bg-stone-50',
                    };
                    return (
                      <tr key={order.id} className="hover:bg-stone-50/70">
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold tabular-nums">
                          {order.orderNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#141413]">{order.customerName}</p>
                          <p className="text-xs text-stone-500">{order.customerEmail}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-stone-600">
                          {order.shippingCity}, {order.shippingPostalCode}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-stone-600 tabular-nums">
                          {formatDate(order.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 text-xs font-medium border ${meta.borderClass} ${meta.textClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium tabular-nums">
                          {formatPrice(order.totalCents)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openOrderModal(order)}
                            className="px-3 py-1.5 border border-stone-300 text-xs font-medium text-[#141413] hover:bg-stone-100 whitespace-nowrap cursor-pointer"
                          >
                            Update Status
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-stone-200">
          <div className="px-6 py-4 border-b border-stone-200">
            <h2 className="text-base font-semibold text-[#141413]">Registered Accounts &amp; Roles</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-[#F7F7F5] text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Name</th>
                  <th className="py-3 px-4 font-medium">Email</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Joined</th>
                  <th className="py-3 px-4 font-medium text-right">Access Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4 font-medium text-[#141413]">{u.name || '—'}</td>
                    <td className="py-3 px-4 text-stone-600">{u.email}</td>
                    <td className="py-3 px-4 text-xs font-medium">
                      {u.role === 'admin' ? 'Administrator' : 'Customer'}
                    </td>
                    <td className="py-3 px-4 text-xs text-stone-500 tabular-nums">
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={u.id === dbUser.id}
                        onClick={() => handleToggleUserRole(u)}
                        className="px-3 py-1.5 border border-stone-300 text-xs font-medium text-[#141413] hover:bg-stone-100 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                      >
                        {u.role === 'admin' ? 'Set Customer' : 'Promote Admin'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Create / Edit Modal */}
      {showProductModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl bg-white border border-stone-200 shadow-2xl max-h-[90vh] overflow-y-auto p-6 md:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200">
              <h3 className="font-editorial text-2xl font-semibold text-[#141413]">
                {editingProduct ? 'Edit Product' : 'New Catalog Product'}
              </h3>
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="w-9 h-9 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">SKU</label>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="VSP-LMP-07"
                    className="w-full h-10 px-3 border border-stone-300 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full h-10 px-3 border border-stone-300 text-sm bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-stone-700 mb-1">Product Name</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Cast Bronze Table Tray"
                    className="w-full h-10 px-3 border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Price (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={form.priceDollars}
                    onChange={(e) => setForm({ ...form, priceDollars: e.target.value })}
                    className="w-full h-10 px-3 border border-stone-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Inventory Stock</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full h-10 px-3 border border-stone-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Materials</label>
                  <input
                    type="text"
                    required
                    value={form.materials}
                    onChange={(e) => setForm({ ...form, materials: e.target.value })}
                    placeholder="Solid Brushed Bronze"
                    className="w-full h-10 px-3 border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Dimensions</label>
                  <input
                    type="text"
                    required
                    value={form.dimensions}
                    onChange={(e) => setForm({ ...form, dimensions: e.target.value })}
                    placeholder="24 × 16 × 2.5 cm"
                    className="w-full h-10 px-3 border border-stone-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Studio Image Asset
                  </label>
                  <input
                    type="text"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="/src/assets/images/..."
                    className="w-full h-10 px-3 border border-stone-300 text-sm font-mono"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {STUDIO_IMAGE_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setForm({ ...form, imageUrl: preset.url })}
                        className="px-2.5 py-1 border border-stone-300 text-xs text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-stone-700 mb-1">Description</label>
                  <textarea
                    rows={3}
                    required
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full p-3 border border-stone-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    />
                    <span>Featured in Catalog</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    />
                    <span>Active on Storefront</span>
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-stone-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="px-4 py-2 border border-stone-300 text-sm text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
                >
                  {savingProduct ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Status Update Modal */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white border border-stone-200 shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200">
              <div>
                <p className="font-mono text-xs text-stone-500">{editingOrder.orderNumber}</p>
                <h3 className="font-editorial text-2xl font-semibold text-[#141413]">
                  Update Fulfillment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="w-9 h-9 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOrderStatus} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Order Stage
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                  className="w-full h-10 px-3 border border-stone-300 text-sm bg-white"
                >
                  <option value="confirmed">Confirmed</option>
                  <option value="preparing">Preparing Shipment</option>
                  <option value="shipped">In Transit / Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled (Restores Stock)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Carrier Tracking Code
                </label>
                <input
                  type="text"
                  value={nextTrackingCode}
                  onChange={(e) => setNextTrackingCode(e.target.value)}
                  placeholder="TRK-88219A"
                  className="w-full h-10 px-3 border border-stone-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Customer Timeline Note (Optional)
                </label>
                <textarea
                  rows={2}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Custom crating complete; handed over to express courier."
                  className="w-full p-3 border border-stone-300 text-sm"
                />
              </div>

              <div className="pt-4 border-t border-stone-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 border border-stone-300 text-sm text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOrder}
                  className="px-5 py-2 bg-[#141413] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer"
                >
                  {savingOrder ? 'Updating...' : 'Save Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
