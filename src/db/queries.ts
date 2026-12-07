import { and, desc, eq, gte, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  cartItems,
  orderEvents,
  orderItems,
  orders,
  products,
  users,
} from './schema.ts';
import { INITIAL_PRODUCTS } from './seed-data.ts';

const INITIAL_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'sabi42047@gmail.com').trim().toLowerCase();

function isInitialAdminEmail(email: string): boolean {
  return email.trim().toLowerCase() === INITIAL_ADMIN_EMAIL;
}

export async function getOrCreateUser(uid: string, email: string, name: string) {
  try {
    const adminDefault = isInitialAdminEmail(email);
    const updateSet: { email: string; name: string; role?: string } = {
      email,
      name: name || email.split('@')[0] || 'Customer',
    };
    if (adminDefault) {
      updateSet.role = 'admin';
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        name: name || email.split('@')[0] || 'Customer',
        role: adminDefault ? 'admin' : 'user',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: updateSet,
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed (getOrCreateUser):', error);
    throw new Error('Unable to synchronize user account.', { cause: error });
  }
}

export async function ensureProductsSeeded() {
  try {
    const existingCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(products);

    if ((existingCount[0]?.count ?? 0) === 0) {
      await db.insert(products).values(INITIAL_PRODUCTS).onConflictDoNothing();
    }
  } catch (error) {
    console.error('Database seed failed:', error);
    throw new Error('Unable to initialize product catalog.', { cause: error });
  }
}

export async function listProducts(params: {
  category?: string;
  search?: string;
  includeInactive?: boolean;
}) {
  try {
    await ensureProductsSeeded();

    const conditions = [];
    if (!params.includeInactive) {
      conditions.push(eq(products.active, true));
    }
    if (params.category && params.category !== 'All') {
      conditions.push(eq(products.category, params.category));
    }
    if (params.search && params.search.trim().length > 0) {
      const term = `%${params.search.trim()}%`;
      conditions.push(
        or(
          ilike(products.name, term),
          ilike(products.sku, term),
          ilike(products.category, term),
          ilike(products.materials, term),
          ilike(products.description, term)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    return await db
      .select()
      .from(products)
      .where(whereClause)
      .orderBy(desc(products.featured), products.id);
  } catch (error) {
    console.error('Database query failed (listProducts):', error);
    throw new Error('Failed to load products from catalog.', { cause: error });
  }
}

export async function getProductById(id: number) {
  try {
    const rows = await db.select().from(products).where(eq(products.id, id));
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed (getProductById):', error);
    throw new Error('Failed to load product details.', { cause: error });
  }
}

export async function createProduct(input: {
  sku: string;
  name: string;
  category: string;
  description: string;
  materials: string;
  dimensions: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  featured: boolean;
  active: boolean;
}) {
  try {
    const baseSlug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug}-${Date.now().toString(36)}`;

    const rows = await db
      .insert(products)
      .values({
        sku: input.sku.trim().toUpperCase(),
        name: input.name.trim(),
        slug,
        category: input.category.trim(),
        description: input.description.trim(),
        materials: input.materials.trim(),
        dimensions: input.dimensions.trim(),
        priceCents: input.priceCents,
        stock: input.stock,
        imageUrl: input.imageUrl.trim(),
        featured: input.featured,
        active: input.active,
      })
      .returning();

    return rows[0];
  } catch (error) {
    console.error('Database query failed (createProduct):', error);
    throw new Error('Failed to create product. Check that the SKU is unique.', { cause: error });
  }
}

export async function updateProduct(
  id: number,
  input: Partial<{
    sku: string;
    name: string;
    category: string;
    description: string;
    materials: string;
    dimensions: string;
    priceCents: number;
    stock: number;
    imageUrl: string;
    featured: boolean;
    active: boolean;
  }>
) {
  try {
    const rows = await db
      .update(products)
      .set({
        ...input,
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed (updateProduct):', error);
    throw new Error('Failed to update product.', { cause: error });
  }
}

export async function deleteOrArchiveProduct(id: number) {
  try {
    const linkedOrders = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(orderItems)
      .where(eq(orderItems.productId, id));

    if ((linkedOrders[0]?.count ?? 0) > 0) {
      const updated = await db
        .update(products)
        .set({ active: false, updatedAt: new Date() })
        .where(eq(products.id, id))
        .returning();
      return { archived: true, product: updated[0] || null };
    }

    const deleted = await db.delete(products).where(eq(products.id, id)).returning();
    return { archived: false, product: deleted[0] || null };
  } catch (error) {
    console.error('Database query failed (deleteOrArchiveProduct):', error);
    throw new Error('Failed to remove product.', { cause: error });
  }
}

export async function getUserCart(userId: number) {
  try {
    const rows = await db
      .select({
        id: cartItems.id,
        productId: cartItems.productId,
        quantity: cartItems.quantity,
        product: products,
      })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(and(eq(cartItems.userId, userId), eq(products.active, true)))
      .orderBy(cartItems.id);

    return rows;
  } catch (error) {
    console.error('Database query failed (getUserCart):', error);
    throw new Error('Failed to load shopping bag.', { cause: error });
  }
}

export async function setCartItemQuantity(
  userId: number,
  productId: number,
  quantity: number
) {
  try {
    if (quantity <= 0) {
      await db
        .delete(cartItems)
        .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)));
      return await getUserCart(userId);
    }

    const prodRows = await db.select().from(products).where(eq(products.id, productId));
    const product = prodRows[0];
    if (!product || !product.active) {
      throw new Error('Product is unavailable.');
    }

    const clampedQty = Math.min(quantity, Math.max(1, product.stock));

    await db
      .insert(cartItems)
      .values({
        userId,
        productId,
        quantity: clampedQty,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [cartItems.userId, cartItems.productId],
        set: {
          quantity: clampedQty,
          updatedAt: new Date(),
        },
      });

    return await getUserCart(userId);
  } catch (error) {
    console.error('Database query failed (setCartItemQuantity):', error);
    if (error instanceof Error && error.message === 'Product is unavailable.') {
      throw error;
    }
    throw new Error('Failed to update shopping bag.', { cause: error });
  }
}

export async function syncGuestCart(
  userId: number,
  items: Array<{ productId: number; quantity: number }>
) {
  try {
    for (const item of items) {
      if (!Number.isInteger(item.productId) || item.quantity <= 0) continue;
      const existing = await db
        .select()
        .from(cartItems)
        .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, item.productId)));

      const prodRows = await db.select().from(products).where(eq(products.id, item.productId));
      const product = prodRows[0];
      if (!product || !product.active || product.stock <= 0) continue;

      const combinedQty = Math.min(
        (existing[0]?.quantity ?? 0) + item.quantity,
        product.stock
      );

      await db
        .insert(cartItems)
        .values({
          userId,
          productId: item.productId,
          quantity: combinedQty,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [cartItems.userId, cartItems.productId],
          set: {
            quantity: combinedQty,
            updatedAt: new Date(),
          },
        });
    }
    return await getUserCart(userId);
  } catch (error) {
    console.error('Database query failed (syncGuestCart):', error);
    throw new Error('Failed to sync shopping bag.', { cause: error });
  }
}

export async function createOrderFromCheckout(
  userId: number,
  input: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    shippingCity: string;
    shippingPostalCode: string;
    paymentMethod: 'card' | 'cod';
    notes?: string;
    items: Array<{ productId: number; quantity: number }>;
  }
) {
  try {
    return await db.transaction(async (tx) => {
      let subtotalCents = 0;
      const resolvedItems: Array<{
        productId: number;
        productName: string;
        productSku: string;
        productImage: string;
        unitPriceCents: number;
        quantity: number;
      }> = [];

      for (const reqItem of input.items) {
        const prodRows = await tx
          .select()
          .from(products)
          .where(eq(products.id, reqItem.productId));
        const prod = prodRows[0];

        if (!prod || !prod.active) {
          throw new Error(`One of the selected items is no longer available.`);
        }

        const updatedStockRows = await tx
          .update(products)
          .set({
            stock: sql`${products.stock} - ${reqItem.quantity}`,
            updatedAt: new Date(),
          })
          .where(and(eq(products.id, prod.id), gte(products.stock, reqItem.quantity)))
          .returning();

        if (updatedStockRows.length === 0) {
          throw new Error(`Insufficient inventory for ${prod.name}. Only ${prod.stock} left.`);
        }

        subtotalCents += prod.priceCents * reqItem.quantity;
        resolvedItems.push({
          productId: prod.id,
          productName: prod.name,
          productSku: prod.sku,
          productImage: prod.imageUrl,
          unitPriceCents: prod.priceCents,
          quantity: reqItem.quantity,
        });
      }

      const shippingCents = subtotalCents >= 25000 ? 0 : 1800;
      const totalCents = subtotalCents + shippingCents;

      const randomDigits = Math.floor(1000 + Math.random() * 9000);
      const timeCode = Date.now().toString().slice(-3);
      const orderNumber = `VSP-${timeCode}${randomDigits}`;
      const trackingCode = `TRK-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

      const insertedOrders = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId,
          customerName: input.customerName.trim(),
          customerEmail: input.customerEmail.trim(),
          customerPhone: input.customerPhone.trim(),
          shippingAddress: input.shippingAddress.trim(),
          shippingCity: input.shippingCity.trim(),
          shippingPostalCode: input.shippingPostalCode.trim(),
          paymentMethod: input.paymentMethod,
          status: 'confirmed',
          subtotalCents,
          shippingCents,
          totalCents,
          trackingCode,
          notes: (input.notes || '').trim(),
        })
        .returning();

      const order = insertedOrders[0];

      const insertedItems = await tx
        .insert(orderItems)
        .values(
          resolvedItems.map((item) => ({
            orderId: order.id,
            ...item,
          }))
        )
        .returning();

      const initialEventDetail =
        input.paymentMethod === 'cod'
          ? 'Cash on Delivery order verified and scheduled for studio packaging.'
          : 'Card authorization complete. Order queued for studio inspection and packing.';

      const insertedEvents = await tx
        .insert(orderEvents)
        .values({
          orderId: order.id,
          status: 'confirmed',
          title: 'Order Confirmed',
          detail: initialEventDetail,
        })
        .returning();

      await tx.delete(cartItems).where(eq(cartItems.userId, userId));

      return {
        ...order,
        items: insertedItems,
        events: insertedEvents,
      };
    });
  } catch (error) {
    console.error('Database transaction failed (createOrderFromCheckout):', error);
    if (
      error instanceof Error &&
      (error.message.includes('Insufficient inventory') ||
        error.message.includes('no longer available'))
    ) {
      throw error;
    }
    throw new Error('Unable to place order. Please review your details and try again.', {
      cause: error,
    });
  }
}

async function hydrateOrders(orderList: (typeof orders.$inferSelect)[]) {
  if (orderList.length === 0) return [];
  const results = [];
  for (const order of orderList) {
    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id))
      .orderBy(orderItems.id);
    const events = await db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, order.id))
      .orderBy(desc(orderEvents.createdAt), desc(orderEvents.id));
    results.push({ ...order, items, events });
  }
  return results;
}

export async function getUserOrders(userId: number) {
  try {
    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));

    return await hydrateOrders(userOrders);
  } catch (error) {
    console.error('Database query failed (getUserOrders):', error);
    throw new Error('Failed to load order history.', { cause: error });
  }
}

export async function trackOrderLookup(orderNumber: string, email: string) {
  try {
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber.trim().toUpperCase()));

    const order = rows[0];
    if (!order || order.customerEmail.trim().toLowerCase() !== email.trim().toLowerCase()) {
      return null;
    }

    const hydrated = await hydrateOrders([order]);
    const full = hydrated[0];
    return {
      orderNumber: full.orderNumber,
      status: full.status,
      trackingCode: full.trackingCode,
      shippingCity: full.shippingCity,
      paymentMethod: full.paymentMethod,
      subtotalCents: full.subtotalCents,
      shippingCents: full.shippingCents,
      totalCents: full.totalCents,
      createdAt: full.createdAt,
      items: full.items,
      events: full.events,
    };
  } catch (error) {
    console.error('Database query failed (trackOrderLookup):', error);
    throw new Error('Failed to look up order status.', { cause: error });
  }
}

export async function listAllOrdersAdmin() {
  try {
    const allOrders = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt));
    return await hydrateOrders(allOrders);
  } catch (error) {
    console.error('Database query failed (listAllOrdersAdmin):', error);
    throw new Error('Failed to load studio orders.', { cause: error });
  }
}

const STATUS_LABELS: Record<string, { title: string; defaultDetail: string }> = {
  confirmed: {
    title: 'Order Confirmed',
    defaultDetail: 'Order verified and queued for studio preparation.',
  },
  preparing: {
    title: 'Preparing Shipment',
    defaultDetail: 'Pieces are undergoing quality inspection and custom crating.',
  },
  shipped: {
    title: 'In Transit',
    defaultDetail: 'Dispatched from studio warehouse with insured courier.',
  },
  delivered: {
    title: 'Delivered',
    defaultDetail: 'Shipment delivered and signed at destination address.',
  },
  cancelled: {
    title: 'Order Cancelled',
    defaultDetail: 'Order cancelled and reserved inventory returned to studio stock.',
  },
};

export async function updateOrderStatusAdmin(
  orderId: number,
  nextStatus: string,
  trackingCode?: string,
  customNote?: string
) {
  try {
    return await db.transaction(async (tx) => {
      const rows = await tx.select().from(orders).where(eq(orders.id, orderId));
      const existing = rows[0];
      if (!existing) return null;

      if (nextStatus === 'cancelled' && existing.status !== 'cancelled') {
        const items = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, orderId));

        for (const item of items) {
          await tx
            .update(products)
            .set({
              stock: sql`${products.stock} + ${item.quantity}`,
              updatedAt: new Date(),
            })
            .where(eq(products.id, item.productId));
        }
      }

      const updatedRows = await tx
        .update(orders)
        .set({
          status: nextStatus,
          trackingCode:
            trackingCode !== undefined && trackingCode.trim()
              ? trackingCode.trim()
              : existing.trackingCode,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId))
        .returning();

      const meta = STATUS_LABELS[nextStatus] || {
        title: `Status: ${nextStatus}`,
        defaultDetail: 'Order status updated by studio fulfillment.',
      };

      await tx.insert(orderEvents).values({
        orderId,
        status: nextStatus,
        title: meta.title,
        detail: customNote?.trim() || meta.defaultDetail,
      });

      const hydrated = await hydrateOrders([updatedRows[0]]);
      return hydrated[0];
    });
  } catch (error) {
    console.error('Database query failed (updateOrderStatusAdmin):', error);
    throw new Error('Failed to update order status.', { cause: error });
  }
}

export async function listUsersAdmin() {
  try {
    return await db.select().from(users).orderBy(users.id);
  } catch (error) {
    console.error('Database query failed (listUsersAdmin):', error);
    throw new Error('Failed to load users list.', { cause: error });
  }
}

export async function updateUserRoleAdmin(targetUserId: number, role: 'admin' | 'user') {
  try {
    const rows = await db
      .update(users)
      .set({ role })
      .where(eq(users.id, targetUserId))
      .returning();
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed (updateUserRoleAdmin):', error);
    throw new Error('Failed to update user role.', { cause: error });
  }
}
