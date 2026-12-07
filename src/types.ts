export type UserRole = 'admin' | 'user';

export interface AppUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  materials: string;
  dimensions: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  featured: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: number;
  quantity: number;
  product: Product;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productSku: string;
  productImage: string;
  unitPriceCents: number;
  quantity: number;
}

export interface OrderEvent {
  id: number;
  orderId: number;
  status: string;
  title: string;
  detail: string;
  createdAt: string;
}

export type OrderStatus = 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled';

export interface Order {
  id: number;
  orderNumber: string;
  userId?: number;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: string;
  shippingCity: string;
  shippingPostalCode?: string;
  paymentMethod: 'card' | 'cod';
  status: OrderStatus;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  trackingCode: string | null;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
  items: OrderItem[];
  events: OrderEvent[];
}

export type ActiveView = 'storefront' | 'checkout' | 'orders' | 'admin';
