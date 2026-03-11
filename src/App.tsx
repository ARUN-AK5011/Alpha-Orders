import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Product, Order, CartItem, OrderStatus, ProductVariant, PaymentMethod } from './types';
import {
  saveProduct,
  deleteProduct,
  createOrder,
  updateOrderStatus,
  updateOrderPayment,
  processSyncQueue,
  deleteAllOrders,
  deleteAllProducts,
  archiveOrder,
  subscribeToProducts,
  subscribeToOrders,
} from './utils/store';
import { CustomerView } from './components/CustomerView';
import { DashboardView } from './components/DashboardView';
import { CartSidebar } from './components/CartSidebar';
import { Toaster } from './components/ui/sonner';
import { toast } from 'sonner@2.0.3';
import { Button } from './components/ui/button';
import { LayoutDashboard, Coffee, WifiOff, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ConflictResolutionModal } from './components/ConflictResolutionModal';
import { LoginModal } from './components/LoginModal';
import { OrderTracker } from './components/OrderTracker';
import { useTrackedOrders } from './hooks/useTrackedOrders';
import { auth } from './utils/firebase/config';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { seedProductsIfEmpty } from './utils/seedProducts';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './components/ui/alert-dialog';

export default function App() {
  const [view, setView] = useState<'customer' | 'dashboard'>('customer');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [conflictData, setConflictData] = useState<{ local: Product; server: Product } | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [showLogoutAlert, setShowLogoutAlert] = useState(false);
  const [showStaffAlert, setShowStaffAlert] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [trackedOrderId, setTrackedOrderId] = useState<string | null>(null);

  // Persisted order ID list (localStorage)
  const { trackedIds, addTrackedOrder, removeTrackedOrder } = useTrackedOrders();

  // Track first-load of each collection to know when to hide the splash
  const productsReadyRef = useRef(false);
  const ordersReadyRef = useRef(false);

  // ── Firebase Auth ────────────────────────────────────────────────────────────
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setIsAuthenticated(!!user);
    });
    return () => unsubscribe();
  }, []);

  // ── Real-time Firestore Listeners ─────────────────────────────────────────────
  useEffect(() => {
    const checkReady = () => {
      if (productsReadyRef.current && ordersReadyRef.current) {
        setIsLoading(false);
      }
    };

    // One-time async init (seed + flush offline queue), non-blocking
    const init = async () => {
      if (navigator.onLine) {
        try {
          await seedProductsIfEmpty();
          await processSyncQueue();
        } catch (e) {
          console.error('Init error:', e);
        }
      }
    };
    init();

    // ── Products snapshot ────────────────────────────────────────────────────
    const unsubProducts = subscribeToProducts(
      (prods) => {
        setProducts(prods);
        setIsOnline(true);
        if (!productsReadyRef.current) {
          productsReadyRef.current = true;
          checkReady();
        }
      },
      (_err) => {
        setIsOnline(false);
        if (!productsReadyRef.current) {
          productsReadyRef.current = true;
          checkReady();
        }
      }
    );

    // ── Orders snapshot ──────────────────────────────────────────────────────
    const unsubOrders = subscribeToOrders(
      (ords) => {
        setOrders(ords);
        if (!ordersReadyRef.current) {
          ordersReadyRef.current = true;
          checkReady();
        }
      },
      (_err) => {
        if (!ordersReadyRef.current) {
          ordersReadyRef.current = true;
          checkReady();
        }
      }
    );

    return () => {
      unsubProducts();
      unsubOrders();
    };
  }, []);

  // ── Online / Offline Events ───────────────────────────────────────────────────
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      toast.info('Reconnecting…');
      try {
        await processSyncQueue();
        toast.success('Sync complete — live updates resumed');
      } catch {
        toast.error('Sync failed');
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.error('You are offline. Changes may not be saved.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // ── "Sync Now" — just flushes the offline queue; onSnapshot handles the rest ─
  const loadData = useCallback(async () => {
    if (!navigator.onLine) {
      setIsOnline(false);
      return;
    }
    try {
      await processSyncQueue();
      setIsOnline(true);
    } catch (e) {
      console.error('Sync failed:', e);
      toast.error('Sync failed');
    }
  }, []);

  // ── Cart ──────────────────────────────────────────────────────────────────────
  const handleAddToCart = (product: Product, variant?: ProductVariant) => {
    setCart((prev) => {
      const cartItemId = variant ? `${product.id}-${variant.id}` : product.id;
      const price = variant ? variant.price : product.price;
      const existing = prev.find((item) => item.id === cartItemId);
      if (existing) {
        return prev.map((item) =>
          item.id === cartItemId ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, id: cartItemId, price, selectedVariant: variant, quantity: 1 }];
    });
    toast.success(`Added ${product.name}${variant ? ` (${variant.name})` : ''} to cart`);
  };

  const handleUpdateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === productId ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== productId));
  };

  // ── Checkout ──────────────────────────────────────────────────────────────────
  const handleCheckout = async (customerName: string, paymentMethod: PaymentMethod) => {
    setIsPlacingOrder(true);
    try {
      const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
      const newOrder = await createOrder(customerName, cart, total, paymentMethod);
      setCart([]);
      setIsCartOpen(false);
      // Persist to localStorage + open tracker
      addTrackedOrder(newOrder.id);
      setTrackedOrderId(newOrder.id);
      toast.success('Order placed! Tracking your order live…');
      if (!navigator.onLine) {
        setOrders((prev) => [newOrder, ...prev]);
      }
    } catch {
      toast.error('Failed to place order. Please try again.');
    } finally {
      setIsPlacingOrder(false);
    }
  };

  // ── Product Handlers ──────────────────────────────────────────────────────────
  const handleAddProduct = async (product: Product) => {
    try {
      await saveProduct(product);
      toast.success(product.id ? 'Product updated' : 'Product saved to menu');
      // onSnapshot fires and updates state automatically
    } catch (error: any) {
      if (error.message?.includes('Conflict')) {
        setConflictData({ local: product, server: error.serverVersion });
      } else {
        toast.error(error.message || 'Failed to save product');
      }
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteProduct(id);
      toast.success('Product removed');
      // onSnapshot fires automatically
    } catch {
      toast.error('Failed to delete product');
    }
  };

  // ── Conflict Resolution ───────────────────────────────────────────────────────
  const handleResolveConflict = async (strategy: 'local' | 'server') => {
    if (!conflictData) return;
    if (strategy === 'local') {
      try {
        await saveProduct(conflictData.local, true);
        toast.success('Conflict resolved: Your changes were saved.');
        // onSnapshot propagates the new server state
      } catch {
        toast.error('Failed to force save.');
      }
    } else {
      toast.info('Conflict resolved: Server version kept.');
      // onSnapshot is already serving the server version — no action needed
    }
    setConflictData(null);
  };

  // ── Order Status / Payment ────────────────────────────────────────────────────
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await updateOrderStatus(orderId, status);
      // Offline: optimistically update React state; onSnapshot handles online case
      if (!navigator.onLine) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status, updatedAt: Date.now() } : o))
        );
      }
      toast.success(`Order marked as ${status}`);
    } catch {
      toast.error('Failed to update order status');
    }
  };

  const handleUpdateOrderPayment = async (
    orderId: string,
    paymentMethod: PaymentMethod,
    status?: OrderStatus
  ) => {
    try {
      await updateOrderPayment(orderId, paymentMethod, status);
      if (!navigator.onLine) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? { ...o, paymentMethod, ...(status ? { status } : {}), updatedAt: Date.now() }
              : o
          )
        );
      }
      toast.success('Payment recorded');
    } catch {
      toast.error('Failed to update payment');
    }
  };

  // ── Retry Connection ──────────────────────────────────────────────────────────
  const handleRetryConnection = async () => {
    toast.info('Attempting to reconnect…');
    try {
      await processSyncQueue();
      if (navigator.onLine) {
        setIsOnline(true);
        toast.success('Reconnected — live updates active');
      } else {
        toast.error('Still offline');
      }
    } catch {
      toast.error('Connection failed');
    }
  };

  // ── View Toggle / Auth ────────────────────────────────────────────────────────
  const handleViewToggle = () => {
    if (view === 'customer') setShowStaffAlert(true);
    else setShowLogoutAlert(true);
  };

  const confirmLogout = async () => {
    try {
      await signOut(auth);
      setIsAuthenticated(false);
      setView('customer');
      setShowLogoutAlert(false);
      toast.success('Logged out successfully');
    } catch {
      toast.error('Logout failed');
    }
  };

  const confirmStaffAccess = () => {
    setShowStaffAlert(false);
    if (isAuthenticated) setView('dashboard');
    else setIsLoginOpen(true);
  };

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    setView('dashboard');
    setIsLoginOpen(false);
  };

  // ── Splash Screen ─────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-stone-50 gap-5">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="size-20 rounded-3xl bg-gradient-to-br from-orange-500 to-orange-700 flex items-center justify-center shadow-2xl shadow-orange-200"
        >
          <Coffee className="size-10 text-white" />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="flex flex-col items-center gap-2"
        >
          <p className="font-bold text-stone-800" style={{ fontSize: '1.1rem' }}>Alpha Order</p>
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="size-1.5 rounded-full bg-orange-400"
                animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1, 0.8] }}
                transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.2 }}
              />
            ))}
          </div>
          <p className="text-xs text-stone-400 mt-1">Connecting live updates…</p>
        </motion.div>
      </div>
    );
  }

  return (
    <>
      {/* ── View Toggle FAB ─────────────────────────────────────────────────── */}
      <div className="fixed bottom-6 right-6 z-50">
        <motion.button
          whileTap={{ scale: 0.9 }}
          whileHover={{ scale: 1.08 }}
          onClick={handleViewToggle}
          title={view === 'customer' ? 'Switch to Staff Dashboard' : 'Switch to Customer View'}
          className="size-14 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white shadow-2xl shadow-zinc-400/30 flex items-center justify-center border-2 border-white/10 transition-colors"
        >
          <AnimatePresence mode="wait">
            {view === 'customer' ? (
              <motion.span
                key="dashboard"
                initial={{ rotate: -30, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 30, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <LayoutDashboard className="size-6" />
              </motion.span>
            ) : (
              <motion.span
                key="customer"
                initial={{ rotate: 30, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: -30, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <Coffee className="size-6" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      {view === 'customer' ? (
        <CustomerView
          products={products}
          addToCart={handleAddToCart}
          cart={cart}
          openCart={() => setIsCartOpen(true)}
          trackedOrderIds={trackedIds}
          orders={orders}
          onOpenTracker={(id) => setTrackedOrderId(id)}
          onRemoveTracked={removeTrackedOrder}
        />
      ) : (
        <DashboardView
          products={products}
          orders={orders}
          onAddProduct={handleAddProduct}
          onUpdateProduct={handleAddProduct}
          onDeleteProduct={handleDeleteProduct}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onUpdateOrderPayment={handleUpdateOrderPayment}
          onCreateOrder={async (customerName, items, total, paymentMethod) => {
            const newOrder = await createOrder(customerName, items, total, paymentMethod);
            toast.success('Order created successfully');
            if (!navigator.onLine) {
              setOrders((prev) => [newOrder, ...prev]);
            }
          }}
          onRefresh={loadData}
          isOnline={isOnline}
          onDeleteAllOrders={async () => {
            try {
              await deleteAllOrders();
              toast.success('All history cleared');
              // onSnapshot removes the soft-deleted orders automatically
            } catch {
              toast.error('Failed to clear history');
            }
          }}
          onDeleteAllProducts={async () => {
            try {
              await deleteAllProducts();
              toast.success('All menu items cleared');
              // onSnapshot removes them automatically
            } catch {
              toast.error('Failed to clear menu');
            }
          }}
          onArchiveOrder={async (orderId) => {
            try {
              await archiveOrder(orderId);
              toast.success('Order moved to archive');
              // onSnapshot updates state automatically
            } catch {
              toast.error('Failed to archive order');
            }
          }}
        />
      )}

      {/* ── Offline Banner ───────────────────────────────────────────────────── */}
      <AnimatePresence>
        {!isOnline && (
          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-0 left-0 right-0 bg-zinc-900 text-white text-center py-3 z-[100] flex items-center justify-center gap-3 border-t border-white/10"
          >
            <WifiOff className="size-4 text-red-400" />
            <span className="text-sm font-medium">You are offline — some features may not work.</span>
            <button
              onClick={handleRetryConnection}
              className="flex items-center gap-1 px-3 py-1 bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg text-xs font-medium transition-colors ml-1"
            >
              <RefreshCw className="size-3" />
              Retry
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <CartSidebar
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onCheckout={handleCheckout}
        isPlacingOrder={isPlacingOrder}
      />

      {/* ── Order Tracker Overlay ─────────────────────────────────────────── */}
      <AnimatePresence>
        {trackedOrderId && view === 'customer' && (
          <OrderTracker
            orderId={trackedOrderId}
            orders={orders}
            onClose={() => setTrackedOrderId(null)}
          />
        )}
      </AnimatePresence>

      <ConflictResolutionModal
        isOpen={!!conflictData}
        localProduct={conflictData?.local || null}
        serverProduct={conflictData?.server || null}
        onResolve={handleResolveConflict}
        onCancel={() => setConflictData(null)}
      />

      <LoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        onLogin={handleLoginSuccess}
      />

      {/* ── Logout Confirmation ───────────────────────────────────────────────── */}
      <AlertDialog open={showLogoutAlert} onOpenChange={setShowLogoutAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Logout & Switch to Portal?</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to log out of the Alpha Order dashboard and return to the customer portal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmLogout}>Logout & Switch</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Staff Access Confirmation ─────────────────────────────────────────── */}
      <AlertDialog open={showStaffAlert} onOpenChange={setShowStaffAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Staff Access Only</AlertDialogTitle>
            <AlertDialogDescription>
              Are you a staff member trying to access the Alpha Order dashboard?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>No, I'm a Customer</AlertDialogCancel>
            <AlertDialogAction onClick={confirmStaffAccess}>Yes, I'm Staff</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Toaster />
    </>
  );
}