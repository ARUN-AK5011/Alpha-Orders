import { Product, Order, PaymentMethod, OrderStatus, LogEntry } from '../types';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  writeBatch,
  addDoc,
  onSnapshot,
} from 'firebase/firestore';
import { db } from './firebase/config';
import { v4 as uuidv4 } from 'uuid';

// ─── Firestore Sanitizer ──────────────────────────────────────────────────────
// Firestore rejects documents that contain `undefined` values anywhere in the
// object tree. Cart items are spread from Product (which has optional fields
// like `variants`, `updatedAt`) and also carry an optional `selectedVariant`.
// This helper recursively strips undefined so writes never fail silently.
const sanitizeForFirestore = (value: any): any => {
  if (Array.isArray(value)) return value.map(sanitizeForFirestore);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, sanitizeForFirestore(v)])
    );
  }
  return value;
};

// ─── Collection References ────────────────────────────────────────────────────
const PRODUCTS_COL = 'products';
const ORDERS_COL = 'orders';
const LOGS_COL = 'logs';

// ─── Local Storage Cache Keys ─────────────────────────────────────────────────
const CACHE_KEYS = {
  PRODUCTS: 'cached_products',
  ORDERS: 'cached_orders',
  SYNC_QUEUE: 'sync_queue',
};

// ─── Mock / Seed Data ─────────────────────────────────────────────────────────
const MOCK_PRODUCTS: Product[] = [
  {
    id: 'mock-1',
    name: 'Classic Cappuccino',
    description: 'Rich espresso with steamed milk and a deep layer of foam.',
    price: 180,
    category: 'Coffee',
    imageUrl: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=500&auto=format&fit=crop&q=60',
    available: true,
    variants: [
      { id: 'v1', name: 'Regular', price: 180 },
      { id: 'v2', name: 'Large', price: 220 },
    ],
    updatedAt: Date.now(),
  },
  {
    id: 'mock-2',
    name: 'Butter Croissant',
    description: 'Flaky, buttery, and freshly baked every morning.',
    price: 120,
    category: 'Bakery',
    imageUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=500&auto=format&fit=crop&q=60',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
  {
    id: 'mock-3',
    name: 'Iced Latte',
    description: 'Espresso poured over ice and milk. Refreshing and energizing.',
    price: 200,
    category: 'Coffee',
    imageUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=500&auto=format&fit=crop&q=60',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
  {
    id: 'mock-4',
    name: 'Masala Chai',
    description: 'Traditional Indian spiced tea brewed with milk and aromatic spices.',
    price: 80,
    category: 'Tea',
    imageUrl: 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?w=500&auto=format&fit=crop&q=60',
    available: true,
    variants: [],
    updatedAt: Date.now(),
  },
];

const MOCK_ORDERS: Order[] = [
  {
    id: 'mock-ord-1',
    customerName: 'Rahul K.',
    items: [{ ...MOCK_PRODUCTS[0], quantity: 1, selectedVariant: MOCK_PRODUCTS[0].variants![0] }],
    totalAmount: 180,
    status: 'ready',
    paymentMethod: 'pending',
    createdAt: Date.now() - 1000 * 60 * 15,
    updatedAt: Date.now() - 1000 * 60 * 5,
    isDeleted: false,
  },
  {
    id: 'mock-ord-2',
    customerName: 'Priya S.',
    items: [{ ...MOCK_PRODUCTS[1], quantity: 2 }],
    totalAmount: 240,
    status: 'preparing',
    paymentMethod: 'upi',
    createdAt: Date.now() - 1000 * 60 * 5,
    updatedAt: Date.now(),
    isDeleted: false,
  },
];

// ─── Sync Queue Types ─────────────────────────────────────────────────────────
interface SyncOperation {
  id: string;
  type:
    | 'save_product'
    | 'delete_product'
    | 'create_order'
    | 'update_order_status'
    | 'update_order_payment'
    | 'log_activity';
  payload: any;
  timestamp: number;
}

export const addToSyncQueue = (operation: Omit<SyncOperation, 'id' | 'timestamp'>) => {
  const queue: SyncOperation[] = JSON.parse(localStorage.getItem(CACHE_KEYS.SYNC_QUEUE) || '[]');
  queue.push({ ...operation, id: uuidv4(), timestamp: Date.now() });
  localStorage.setItem(CACHE_KEYS.SYNC_QUEUE, JSON.stringify(queue));
};

export const getSyncQueue = (): SyncOperation[] =>
  JSON.parse(localStorage.getItem(CACHE_KEYS.SYNC_QUEUE) || '[]');

export const processSyncQueue = async (): Promise<void> => {
  const queue = getSyncQueue();
  if (queue.length === 0) return;

  console.log(`Processing ${queue.length} offline operations...`);
  const failedOps: SyncOperation[] = [];

  for (const op of queue) {
    try {
      switch (op.type) {
        case 'save_product':
          await saveProduct(op.payload, true);
          break;
        case 'delete_product':
          await deleteProduct(op.payload);
          break;
        case 'create_order':
          await _saveOrderRaw(op.payload);
          break;
        case 'update_order_status':
          await updateOrderStatus(op.payload.orderId, op.payload.status);
          break;
        case 'update_order_payment':
          await updateOrderPayment(op.payload.orderId, op.payload.paymentMethod, op.payload.status);
          break;
        case 'log_activity':
          await logActivity(op.payload.action, op.payload.details);
          break;
      }
    } catch (e) {
      failedOps.push(op);
    }
  }

  localStorage.setItem(CACHE_KEYS.SYNC_QUEUE, JSON.stringify(failedOps));
};

// ─── Logging ──────────────────────────────────────────────────────────────────
export const logActivity = async (action: string, details: string): Promise<void> => {
  const log: LogEntry = { id: uuidv4(), action, details, timestamp: Date.now() };

  if (!navigator.onLine) {
    addToSyncQueue({ type: 'log_activity', payload: log });
    return;
  }

  try {
    await setDoc(doc(db, LOGS_COL, log.id), log);
  } catch (e) {
    console.error('Failed to save log', e);
  }
};

export const getLogs = async (): Promise<LogEntry[]> => {
  try {
    const snap = await getDocs(query(collection(db, LOGS_COL), orderBy('timestamp', 'desc')));
    return snap.docs.map((d) => d.data() as LogEntry);
  } catch (e) {
    return [];
  }
};

// ─── Cache Helpers ─────────────────────────────────────────────────────────────
const updateProductCache = (product: Product) => {
  const cached = localStorage.getItem(CACHE_KEYS.PRODUCTS);
  if (cached) {
    const products: Product[] = JSON.parse(cached);
    const idx = products.findIndex((p) => p.id === product.id);
    if (idx >= 0) products[idx] = product;
    else products.push(product);
    localStorage.setItem(CACHE_KEYS.PRODUCTS, JSON.stringify(products));
  }
};

// ─── Products ─────────────────────────────────────────────────────────────────
export const getProducts = async (): Promise<Product[]> => {
  if (!navigator.onLine) {
    const cached = localStorage.getItem(CACHE_KEYS.PRODUCTS);
    return cached ? JSON.parse(cached) : [];
  }

  try {
    const snap = await getDocs(collection(db, PRODUCTS_COL));
    const products = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
    localStorage.setItem(CACHE_KEYS.PRODUCTS, JSON.stringify(products));
    return products;
  } catch (e) {
    console.error('getProducts failed, falling back to cache/mock', e);
    const cached = localStorage.getItem(CACHE_KEYS.PRODUCTS);
    if (cached) return JSON.parse(cached);
    return MOCK_PRODUCTS;
  }
};

export const saveProduct = async (product: Product, force = false): Promise<void> => {
  const id = product.id || uuidv4();
  const newProduct = { ...product, id, updatedAt: Date.now() };

  if (!navigator.onLine && !force) {
    addToSyncQueue({ type: 'save_product', payload: newProduct });
    updateProductCache(newProduct);
    return;
  }

  // Conflict resolution: check if server version is newer
  if (!force && product.id && product.updatedAt) {
    try {
      const serverSnap = await getDoc(doc(db, PRODUCTS_COL, id));
      if (serverSnap.exists()) {
        const serverProduct = serverSnap.data() as Product;
        if (serverProduct.updatedAt && serverProduct.updatedAt > product.updatedAt) {
          const error: any = new Error('Conflict: Product has been updated by another user.');
          error.serverVersion = serverProduct;
          throw error;
        }
      }
    } catch (e: any) {
      if (e.message?.includes('Conflict')) throw e;
    }
  }

  await setDoc(doc(db, PRODUCTS_COL, id), newProduct);
  updateProductCache(newProduct);
  logActivity(
    product.id ? 'Update Product' : 'Add Product',
    `Product ${newProduct.name} was ${product.id ? 'updated' : 'added'}`
  );
};

export const deleteProduct = async (id: string): Promise<void> => {
  if (!navigator.onLine) {
    addToSyncQueue({ type: 'delete_product', payload: id });
    const cached = localStorage.getItem(CACHE_KEYS.PRODUCTS);
    if (cached) {
      const products = JSON.parse(cached);
      localStorage.setItem(
        CACHE_KEYS.PRODUCTS,
        JSON.stringify(products.filter((p: Product) => p.id !== id))
      );
    }
    return;
  }

  const cached = localStorage.getItem(CACHE_KEYS.PRODUCTS);
  const product = cached
    ? (JSON.parse(cached) as Product[]).find((p) => p.id === id)
    : null;

  await deleteDoc(doc(db, PRODUCTS_COL, id));

  if (cached) {
    localStorage.setItem(
      CACHE_KEYS.PRODUCTS,
      JSON.stringify((JSON.parse(cached) as Product[]).filter((p) => p.id !== id))
    );
  }

  logActivity('Delete Product', `Product ${product?.name || id} was deleted`);
};

export const deleteAllProducts = async (): Promise<void> => {
  if (!navigator.onLine) {
    console.warn('Cannot delete all products while offline');
    return;
  }

  try {
    const snap = await getDocs(collection(db, PRODUCTS_COL));
    if (snap.empty) return;

    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();

    localStorage.removeItem(CACHE_KEYS.PRODUCTS);
    logActivity('Delete All Products', 'All menu items were cleared by admin');
  } catch (e) {
    console.error('Failed to delete all products', e);
    throw e;
  }
};

export const subscribeToProducts = (
  callback: (products: Product[]) => void,
  onError?: (error: Error) => void
): (() => void) => {
  return onSnapshot(
    collection(db, PRODUCTS_COL),
    (snap) => {
      const products = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
      localStorage.setItem(CACHE_KEYS.PRODUCTS, JSON.stringify(products));
      callback(products);
    },
    (error) => {
      console.error('Products snapshot error:', error);
      onError?.(error);
      const cached = localStorage.getItem(CACHE_KEYS.PRODUCTS);
      if (cached) {
        try { callback(JSON.parse(cached)); } catch (_) {}
      }
    }
  );
};

// ─── Orders ───────────────────────────────────────────────────────────────────
export const getOrders = async (): Promise<Order[]> => {
  if (!navigator.onLine) {
    const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
    return cached ? JSON.parse(cached) : [];
  }

  try {
    const snap = await getDocs(query(collection(db, ORDERS_COL), orderBy('createdAt', 'desc')));
    const orders = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));

    // Background: expire archived orders older than 30 days
    checkArchivedExpiration(orders).catch((err) =>
      console.error('Failed to check archive expiration', err)
    );

    localStorage.setItem(CACHE_KEYS.ORDERS, JSON.stringify(orders));
    return orders.filter((o) => !o.isDeleted);
  } catch (e) {
    console.error('getOrders failed, falling back to cache/mock', e);
    const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
    if (cached) return JSON.parse(cached);
    return MOCK_ORDERS;
  }
};

export const createOrder = async (
  customerName: string,
  items: any[],
  totalAmount: number,
  paymentMethod: PaymentMethod = 'pending'
): Promise<Order> => {
  const id = uuidv4();
  const now = Date.now();

  // Sanitize each cart item to remove undefined fields before writing to Firestore
  const sanitizedItems = items.map((item) => sanitizeForFirestore(item));

  const newOrder: Order = {
    id,
    customerName,
    items: sanitizedItems,
    totalAmount,
    status: 'pending',
    paymentMethod,
    createdAt: now,
    updatedAt: now,
  };

  if (!navigator.onLine) {
    addToSyncQueue({ type: 'create_order', payload: newOrder });
    const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
    if (cached) {
      const orders = JSON.parse(cached);
      orders.unshift(newOrder);
      localStorage.setItem(CACHE_KEYS.ORDERS, JSON.stringify(orders));
    }
    return newOrder;
  }

  await setDoc(doc(db, ORDERS_COL, id), newOrder);

  const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
  if (cached) {
    const orders = JSON.parse(cached);
    orders.unshift(newOrder);
    localStorage.setItem(CACHE_KEYS.ORDERS, JSON.stringify(orders));
  }

  logActivity(
    'Create Order',
    `Order #${id.slice(0, 6)} created for ${customerName} (₹${totalAmount})`
  );

  return newOrder;
};

const _saveOrderRaw = async (order: Order): Promise<void> => {
  await setDoc(doc(db, ORDERS_COL, order.id), order);
};

export const updateOrderStatus = async (
  orderId: string,
  status: Order['status']
): Promise<void> => {
  if (!navigator.onLine) {
    addToSyncQueue({ type: 'update_order_status', payload: { orderId, status } });
    const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
    if (cached) {
      const orders: Order[] = JSON.parse(cached);
      const idx = orders.findIndex((o) => o.id === orderId);
      if (idx >= 0) {
        orders[idx] = { ...orders[idx], status, updatedAt: Date.now() };
        localStorage.setItem(CACHE_KEYS.ORDERS, JSON.stringify(orders));
      }
    }
    return;
  }

  const orderRef = doc(db, ORDERS_COL, orderId);
  const snap = await getDoc(orderRef);
  if (snap.exists()) {
    const updatedOrder = { ...snap.data(), status, updatedAt: Date.now() } as Order;
    await setDoc(orderRef, updatedOrder);

    const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
    if (cached) {
      const orders: Order[] = JSON.parse(cached);
      const idx = orders.findIndex((o) => o.id === orderId);
      if (idx >= 0) {
        orders[idx] = updatedOrder;
        localStorage.setItem(CACHE_KEYS.ORDERS, JSON.stringify(orders));
      }
    }
    logActivity('Update Order Status', `Order #${orderId.slice(0, 6)} status → ${status}`);
  }
};

export const updateOrderPayment = async (
  orderId: string,
  paymentMethod: PaymentMethod,
  status?: OrderStatus
): Promise<void> => {
  if (!navigator.onLine) {
    addToSyncQueue({
      type: 'update_order_payment',
      payload: { orderId, paymentMethod, status },
    });
    const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
    if (cached) {
      const orders: Order[] = JSON.parse(cached);
      const idx = orders.findIndex((o) => o.id === orderId);
      if (idx >= 0) {
        const updates: any = { paymentMethod, updatedAt: Date.now() };
        if (status) updates.status = status;
        orders[idx] = { ...orders[idx], ...updates };
        localStorage.setItem(CACHE_KEYS.ORDERS, JSON.stringify(orders));
      }
    }
    return;
  }

  const orderRef = doc(db, ORDERS_COL, orderId);
  const snap = await getDoc(orderRef);
  if (snap.exists()) {
    const updates: any = { paymentMethod, updatedAt: Date.now() };
    if (status) updates.status = status;
    const updatedOrder = { ...snap.data(), ...updates } as Order;
    await setDoc(orderRef, updatedOrder);

    const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
    if (cached) {
      const orders: Order[] = JSON.parse(cached);
      const idx = orders.findIndex((o) => o.id === orderId);
      if (idx >= 0) {
        orders[idx] = updatedOrder;
        localStorage.setItem(CACHE_KEYS.ORDERS, JSON.stringify(orders));
      }
    }
    logActivity(
      'Update Order Payment',
      `Order #${orderId.slice(0, 6)} payment → ${paymentMethod}${status ? ` (Status: ${status})` : ''}`
    );
  }
};

export const archiveOrder = async (orderId: string): Promise<void> => {
  if (!navigator.onLine) {
    console.warn('Cannot archive while offline');
    return;
  }

  const now = Date.now();
  const orderRef = doc(db, ORDERS_COL, orderId);
  const snap = await getDoc(orderRef);
  if (snap.exists()) {
    const updatedOrder: Order = {
      ...(snap.data() as Order),
      isArchived: true,
      archivedAt: now,
      status: 'archived',
      updatedAt: now,
    };
    await setDoc(orderRef, updatedOrder);

    const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
    if (cached) {
      const orders: Order[] = JSON.parse(cached);
      const idx = orders.findIndex((o) => o.id === orderId);
      if (idx >= 0) {
        orders[idx] = updatedOrder;
        localStorage.setItem(CACHE_KEYS.ORDERS, JSON.stringify(orders));
      }
    }
    logActivity('Archive Order', `Order #${orderId.slice(0, 6)} was archived`);
  }
};

export const deleteAllOrders = async (): Promise<void> => {
  if (!navigator.onLine) {
    console.warn('Cannot clear history while offline');
    return;
  }

  try {
    const snap = await getDocs(collection(db, ORDERS_COL));
    if (snap.empty) return;

    const ordersToSoftDelete = snap.docs
      .map((d) => ({ id: d.id, ref: d.ref, data: d.data() as Order }))
      .filter(
        ({ data }) =>
          (data.status === 'completed' || data.status === 'cancelled') && !data.isDeleted
      );

    if (ordersToSoftDelete.length === 0) return;

    const batch = writeBatch(db);
    ordersToSoftDelete.forEach(({ ref, data }) => {
      batch.set(ref, { ...data, isDeleted: true, updatedAt: Date.now() });
    });
    await batch.commit();

    // Update cache
    const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
    if (cached) {
      const orders: Order[] = JSON.parse(cached);
      const updated = orders.map((o) => {
        if ((o.status === 'completed' || o.status === 'cancelled') && !o.isDeleted) {
          return { ...o, isDeleted: true, updatedAt: Date.now() };
        }
        return o;
      });
      localStorage.setItem(CACHE_KEYS.ORDERS, JSON.stringify(updated));
    }

    logActivity('Clear History', 'Order history was cleared (soft delete) by admin');
  } catch (e) {
    console.error('Failed to clear history', e);
    throw e;
  }
};

const checkArchivedExpiration = async (orders: Order[]): Promise<void> => {
  const now = Date.now();
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

  const expired = orders.filter(
    (o) => o.isArchived && !o.isDeleted && o.archivedAt && now - o.archivedAt > THIRTY_DAYS
  );

  if (expired.length === 0) return;

  console.log(`Soft-deleting ${expired.length} expired archived orders...`);
  const batch = writeBatch(db);
  expired.forEach((o) => {
    batch.set(doc(db, ORDERS_COL, o.id), { ...o, isDeleted: true, updatedAt: now });
  });
  await batch.commit();
};

export const subscribeToOrders = (
  callback: (orders: Order[]) => void,
  onError?: (error: Error) => void
): (() => void) => {
  return onSnapshot(
    query(collection(db, ORDERS_COL), orderBy('createdAt', 'desc')),
    (snap) => {
      const all = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
      checkArchivedExpiration(all).catch(console.error);
      localStorage.setItem(CACHE_KEYS.ORDERS, JSON.stringify(all));
      callback(all.filter((o) => !o.isDeleted));
    },
    (error) => {
      console.error('Orders snapshot error:', error);
      onError?.(error);
      const cached = localStorage.getItem(CACHE_KEYS.ORDERS);
      if (cached) {
        try {
          const orders: Order[] = JSON.parse(cached);
          callback(orders.filter((o) => !o.isDeleted));
        } catch (_) {}
      }
    }
  );
};