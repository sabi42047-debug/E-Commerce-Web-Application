import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createOrderFromCheckout,
  createProduct,
  deleteOrArchiveProduct,
  getProductById,
  getUserCart,
  getUserOrders,
  listAllOrdersAdmin,
  listProducts,
  listUsersAdmin,
  setCartItemQuantity,
  syncGuestCart,
  trackOrderLookup,
  updateOrderStatusAdmin,
  updateProduct,
  updateUserRoleAdmin,
} from './src/db/queries.ts';
import { AuthRequest, requireAdmin, requireAuth } from './src/middleware/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES = new Set(['Lighting', 'Tableware', 'Furniture', 'Objects', 'Textiles']);
const ALLOWED_ORDER_STATUSES = new Set([
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
]);

function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Current authenticated user & role sync
  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.dbUser });
  });

  // Public catalog endpoints
  app.get('/api/products', async (req, res) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const items = await listProducts({ category, search, includeInactive: false });
      res.json({ products: items });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load catalog.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/products/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    try {
      const product = await getProductById(id);
      if (!product || !product.active) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      res.json({ product });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load product.';
      res.status(500).json({ error: message });
    }
  });

  // Authenticated cart persistence
  app.get('/api/cart', requireAuth, async (req: AuthRequest, res) => {
    try {
      const items = await getUserCart(req.dbUser!.id);
      res.json({ items });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load cart.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/cart/items', requireAuth, async (req: AuthRequest, res) => {
    const productId = Number(req.body?.productId);
    const quantity = Number(req.body?.quantity);
    if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(quantity) || quantity < 0) {
      return res.status(400).json({ error: 'Valid productId and non-negative integer quantity are required.' });
    }
    try {
      const items = await setCartItemQuantity(req.dbUser!.id, productId, quantity);
      res.json({ items });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update cart.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/cart/sync', requireAuth, async (req: AuthRequest, res) => {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const normalized = rawItems
      .map((item: { productId?: unknown; quantity?: unknown }) => ({
        productId: Number(item?.productId),
        quantity: Number(item?.quantity),
      }))
      .filter(
        (item: { productId: number; quantity: number }) =>
          Number.isInteger(item.productId) &&
          item.productId > 0 &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0
      );

    try {
      const items = await syncGuestCart(req.dbUser!.id, normalized);
      res.json({ items });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to sync cart.';
      res.status(500).json({ error: message });
    }
  });

  // Order placement & customer order history
  app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
    const {
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      shippingCity,
      shippingPostalCode,
      paymentMethod,
      notes,
      items,
    } = req.body || {};

    if (
      typeof customerName !== 'string' ||
      customerName.trim().length < 2 ||
      typeof customerEmail !== 'string' ||
      !customerEmail.includes('@') ||
      typeof customerPhone !== 'string' ||
      customerPhone.trim().length < 6 ||
      typeof shippingAddress !== 'string' ||
      shippingAddress.trim().length < 5 ||
      typeof shippingCity !== 'string' ||
      shippingCity.trim().length < 2 ||
      typeof shippingPostalCode !== 'string' ||
      shippingPostalCode.trim().length < 3
    ) {
      return res.status(400).json({ error: 'Please complete all required shipping and contact fields.' });
    }

    if (paymentMethod !== 'card' && paymentMethod !== 'cod') {
      return res.status(400).json({ error: 'Invalid payment method.' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Your shopping bag is empty.' });
    }

    const parsedItems: Array<{ productId: number; quantity: number }> = [];
    for (const item of items) {
      const productId = Number(item?.productId);
      const quantity = Number(item?.quantity);
      if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
        return res.status(400).json({ error: 'Invalid cart item quantity.' });
      }
      parsedItems.push({ productId, quantity });
    }

    try {
      const order = await createOrderFromCheckout(req.dbUser!.id, {
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        shippingCity,
        shippingPostalCode,
        paymentMethod,
        notes: typeof notes === 'string' ? notes : '',
        items: parsedItems,
      });
      res.status(201).json({ order });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to place order.';
      const status =
        message.includes('Insufficient inventory') || message.includes('no longer available')
          ? 409
          : 500;
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/orders/mine', requireAuth, async (req: AuthRequest, res) => {
    try {
      const orders = await getUserOrders(req.dbUser!.id);
      res.json({ orders });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load orders.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/orders/track', async (req, res) => {
    const orderNumber = typeof req.query.orderNumber === 'string' ? req.query.orderNumber : '';
    const email = typeof req.query.email === 'string' ? req.query.email : '';
    if (!orderNumber.trim() || !email.trim()) {
      return res.status(400).json({ error: 'Order number and email are required.' });
    }
    try {
      const order = await trackOrderLookup(orderNumber, email);
      if (!order) {
        return res.status(404).json({ error: 'No matching order found for that order number and email.' });
      }
      res.json({ order });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to track order.';
      res.status(500).json({ error: message });
    }
  });

  // Admin: Product management
  app.get('/api/admin/products', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const items = await listProducts({ includeInactive: true });
      res.json({ products: items });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load admin catalog.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/products', requireAuth, requireAdmin, async (req, res) => {
    const {
      sku,
      name,
      category,
      description,
      materials,
      dimensions,
      priceCents,
      stock,
      imageUrl,
      featured,
      active,
    } = req.body || {};

    if (
      typeof sku !== 'string' ||
      sku.trim().length < 2 ||
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      typeof category !== 'string' ||
      !ALLOWED_CATEGORIES.has(category) ||
      typeof description !== 'string' ||
      description.trim().length < 5 ||
      typeof materials !== 'string' ||
      materials.trim().length < 2 ||
      typeof dimensions !== 'string' ||
      dimensions.trim().length < 2 ||
      !Number.isInteger(Number(priceCents)) ||
      Number(priceCents) <= 0 ||
      !Number.isInteger(Number(stock)) ||
      Number(stock) < 0
    ) {
      return res.status(400).json({ error: 'Please provide valid product specifications, category, price, and stock.' });
    }

    const cleanImageUrl = typeof imageUrl === 'string' && imageUrl.trim() ? imageUrl.trim() : '';
    if (cleanImageUrl && !isValidImageUrl(cleanImageUrl)) {
      return res.status(400).json({ error: 'Image URL must use https://, http://, or a local asset path.' });
    }

    try {
      const product = await createProduct({
        sku,
        name,
        category,
        description,
        materials,
        dimensions,
        priceCents: Number(priceCents),
        stock: Number(stock),
        imageUrl: cleanImageUrl,
        featured: Boolean(featured),
        active: active !== false,
      });
      res.status(201).json({ product });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create product.';
      res.status(400).json({ error: message });
    }
  });

  app.patch('/api/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const body = req.body || {};
    const updates: Record<string, unknown> = {};

    if (typeof body.sku === 'string' && body.sku.trim().length >= 2) updates.sku = body.sku.trim().toUpperCase();
    if (typeof body.name === 'string' && body.name.trim().length >= 2) updates.name = body.name.trim();
    if (typeof body.category === 'string') {
      if (!ALLOWED_CATEGORIES.has(body.category)) {
        return res.status(400).json({ error: 'Invalid category.' });
      }
      updates.category = body.category;
    }
    if (typeof body.description === 'string' && body.description.trim().length >= 5) {
      updates.description = body.description.trim();
    }
    if (typeof body.materials === 'string' && body.materials.trim().length >= 2) {
      updates.materials = body.materials.trim();
    }
    if (typeof body.dimensions === 'string' && body.dimensions.trim().length >= 2) {
      updates.dimensions = body.dimensions.trim();
    }
    if (body.priceCents !== undefined) {
      const priceCents = Number(body.priceCents);
      if (!Number.isInteger(priceCents) || priceCents <= 0) {
        return res.status(400).json({ error: 'Price must be a positive integer in cents.' });
      }
      updates.priceCents = priceCents;
    }
    if (body.stock !== undefined) {
      const stock = Number(body.stock);
      if (!Number.isInteger(stock) || stock < 0) {
        return res.status(400).json({ error: 'Stock must be a non-negative integer.' });
      }
      updates.stock = stock;
    }
    if (typeof body.imageUrl === 'string') {
      const trimmed = body.imageUrl.trim();
      if (trimmed && !isValidImageUrl(trimmed)) {
        return res.status(400).json({ error: 'Invalid image URL scheme.' });
      }
      updates.imageUrl = trimmed;
    }
    if (typeof body.featured === 'boolean') updates.featured = body.featured;
    if (typeof body.active === 'boolean') updates.active = body.active;

    try {
      const product = await updateProduct(id, updates);
      if (!product) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      res.json({ product });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update product.';
      res.status(400).json({ error: message });
    }
  });

  app.delete('/api/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    try {
      const result = await deleteOrArchiveProduct(id);
      if (!result.product) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to delete product.';
      res.status(500).json({ error: message });
    }
  });

  // Admin: Order fulfillment & tracking management
  app.get('/api/admin/orders', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const orders = await listAllOrdersAdmin();
      res.json({ orders });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load orders.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAuth, requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const { status, trackingCode, note } = req.body || {};
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    if (typeof status !== 'string' || !ALLOWED_ORDER_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }
    try {
      const order = await updateOrderStatusAdmin(
        id,
        status,
        typeof trackingCode === 'string' ? trackingCode : undefined,
        typeof note === 'string' ? note : undefined
      );
      if (!order) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      res.json({ order });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update order status.';
      res.status(500).json({ error: message });
    }
  });

  // Admin: User role management
  app.get('/api/admin/users', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const users = await listUsersAdmin();
      res.json({ users });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load users.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/admin/users/:id/role', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const role = req.body?.role;
    if (!Number.isInteger(id) || id <= 0 || (role !== 'admin' && role !== 'user')) {
      return res.status(400).json({ error: 'Valid user ID and role ("admin" or "user") required.' });
    }
    if (id === req.dbUser!.id && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot revoke your own administrator role.' });
    }
    try {
      const updated = await updateUserRoleAdmin(id, role);
      if (!updated) {
        return res.status(404).json({ error: 'User not found.' });
      }
      res.json({ user: updated });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update user role.';
      res.status(500).json({ error: message });
    }
  });

  // Vite middleware in dev, static serving in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
