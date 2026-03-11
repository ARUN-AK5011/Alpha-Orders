import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Product, Order, OrderStatus, CartItem, ProductVariant, PaymentMethod } from '../types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Switch } from './ui/switch';
import { Badge } from './ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog";
import { ScrollArea } from './ui/scroll-area';
import {
  Plus, Edit, Trash2, CheckCircle, Clock, Coffee, Package,
  ShoppingCart, Minus, X, ChevronDown, Search, RefreshCw,
  IndianRupee, TrendingUp, TrendingDown, Archive, Loader2,
  Trophy, CalendarDays, BarChart2, Flame, ArrowUpRight, ArrowDownRight, Minus as MinusIcon,
  Shield, Copy, Check, Zap, Database, Lock,
} from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import upiQrCode from 'figma:asset/01ff0fd46f3ac9f88d13c197e34ee7a0328fca80.png';
import { v4 as uuidv4 } from 'uuid';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
type Period = 'today' | 'month' | 'all';

interface DashboardViewProps {
  products: Product[];
  orders: Order[];
  onAddProduct: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void> | void;
  onUpdateOrderPayment?: (orderId: string, paymentMethod: PaymentMethod, status?: OrderStatus) => Promise<void> | void;
  onCreateOrder?: (customerName: string, items: CartItem[], total: number, paymentMethod?: PaymentMethod) => Promise<void>;
  onRefresh?: () => Promise<void>;
  isOnline?: boolean;
  onDeleteAllOrders?: () => Promise<void>;
  onDeleteAllProducts?: () => Promise<void>;
  onArchiveOrder?: (orderId: string) => Promise<void>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
const PIE_COLORS = ['#EA580C', '#FDBA74', '#FB923C'];

const fmt = (n: number) =>
  n >= 1000 ? `₹${(n / 1000).toFixed(1)}k` : `₹${n.toFixed(0)}`;

function trendBadge(curr: number, prev: number) {
  if (prev === 0 && curr === 0) return null;
  if (prev === 0) return { label: 'New', color: 'text-emerald-600 bg-emerald-50', icon: <ArrowUpRight className="size-3" /> };
  const pct = ((curr - prev) / prev) * 100;
  if (Math.abs(pct) < 1) return { label: '0%', color: 'text-stone-500 bg-stone-100', icon: <MinusIcon className="size-3" /> };
  const up = pct > 0;
  return {
    label: `${up ? '+' : ''}${pct.toFixed(0)}%`,
    color: up ? 'text-emerald-600 bg-emerald-50' : 'text-red-500 bg-red-50',
    icon: up ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Custom SVG Area Chart  —  replaces recharts AreaChart (no duplicate-key bug)
// ─────────────────────────────────────────────────────────────────────────────
type ChartPoint = { label: string; revenue: number };
function SvgAreaChart({ data, period }: { data: ChartPoint[]; period: 'today' | 'month' | 'all' }) {
  const [tip, setTip] = useState<{ xi: number; yi: number; label: string; revenue: number } | null>(null);

  const W = 560, H = 180;
  const PAD = { top: 8, right: 8, bottom: 26, left: 44 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const maxRev = Math.max(...data.map(d => d.revenue), 1);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => maxRev * f);
  const xStep = data.length > 1 ? period === 'month' ? 5 : period === 'all' ? 2 : Math.max(1, Math.ceil(data.length / 7)) : 1;

  const px = (i: number) => data.length < 2 ? PAD.left + plotW / 2 : PAD.left + (i / (data.length - 1)) * plotW;
  const py = (v: number) => PAD.top + plotH - (v / maxRev) * plotH;

  const pts = data.map((d, i) => ({ x: px(i), y: py(d.revenue) }));
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = pts.length > 0
    ? `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${(PAD.top + plotH).toFixed(1)} L${pts[0].x.toFixed(1)},${(PAD.top + plotH).toFixed(1)} Z`
    : '';

  const fmtY = (v: number) => v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${Math.round(v)}`;
  const colW = data.length > 1 ? plotW / data.length : plotW;

  return (
    <div className="relative w-full h-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full overflow-visible" onMouseLeave={() => setTip(null)}>
        {yTicks.map((t, i) => (
          <g key={`yt-${i}`}>
            <line x1={PAD.left} y1={py(t)} x2={W - PAD.right} y2={py(t)} stroke="#f4f4f5" strokeWidth={1} />
            <text x={PAD.left - 4} y={py(t) + 4} textAnchor="end" fill="#a1a1aa" fontSize={9}>{fmtY(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const show = i === 0 || i === data.length - 1 || i % xStep === 0;
          return show ? (
            <text key={`xl-${i}`} x={px(i)} y={H - 4} textAnchor="middle" fill="#a1a1aa" fontSize={9}>{d.label}</text>
          ) : null;
        })}
        {areaPath && <path d={areaPath} fill="#EA580C" fillOpacity={0.1} />}
        {linePath && <path d={linePath} fill="none" stroke="#EA580C" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />}
        {tip && <circle cx={pts[tip.xi]?.x} cy={pts[tip.xi]?.y} r={4.5} fill="#EA580C" stroke="white" strokeWidth={2} />}
        {data.map((d, i) => (
          <rect
            key={`hr-${i}`}
            x={px(i) - colW / 2}
            y={PAD.top}
            width={colW}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setTip({ xi: i, yi: 0, label: d.label, revenue: d.revenue })}
          />
        ))}
      </svg>
      {tip && (
        <div
          className="absolute pointer-events-none z-10 bg-zinc-900 text-white text-xs rounded-xl px-3 py-2 shadow-xl whitespace-nowrap"
          style={{
            left: `${((pts[tip.xi]?.x ?? 0) / W) * 100}%`,
            top: `${((pts[tip.xi]?.y ?? 0) / H) * 100}%`,
            transform: 'translate(-50%, -130%)',
          }}
        >
          <div className="text-zinc-400 mb-0.5">{tip.label}</div>
          <div className="font-semibold text-orange-400">₹{tip.revenue.toFixed(2)}</div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Custom Horizontal Bar Chart  —  replaces recharts BarChart (no duplicate-key bug)
// ─────────────────────────────────────────────────────────────────────────────
function HBarChart({ data }: { data: { name: string; quantity: number }[] }) {
  const max = Math.max(...data.map(d => d.quantity), 1);
  return (
    <div className="flex flex-col justify-center gap-3 h-full py-2 px-1">
      {data.map((d, i) => (
        <div key={`hb-${d.name}-${i}`} className="flex items-center gap-2.5">
          <div className="w-24 text-xs text-zinc-600 text-right truncate shrink-0" title={d.name}>{d.name}</div>
          <div className="flex-1 h-[18px] rounded-full bg-orange-50 overflow-hidden">
            <div
              className="h-full rounded-full bg-orange-500 transition-all"
              style={{ width: `${(d.quantity / max) * 100}%` }}
            />
          </div>
          <div className="w-7 text-xs text-zinc-500 text-right shrink-0 tabular-nums">{d.quantity}</div>
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────
export function DashboardView({
  products,
  orders,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onUpdateOrderPayment,
  onCreateOrder,
  onRefresh,
  isOnline = true,
  onDeleteAllOrders,
  onDeleteAllProducts,
  onArchiveOrder,
}: DashboardViewProps) {
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPosSubmitting, setIsPosSubmitting] = useState(false);
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(null);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [period, setPeriod] = useState<Period>('today');

  const [cancelOrderDialogOpen, setCancelOrderDialogOpen] = useState(false);
  const [orderToCancelId, setOrderToCancelId] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [historyDeleteDialogOpen, setHistoryDeleteDialogOpen] = useState(false);

  const handleRefresh = async () => {
    if (onRefresh) { setIsRefreshing(true); await onRefresh(); setIsRefreshing(false); }
  };

  // ── Analytics ─────────────────────────────────────────────────────────────
  const analytics = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const yesterdayStart = todayStart - 86400000;
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();

    // ── FIX: Revenue only counts COMPLETED (paid) orders ──────────────────
    const paidOrders = orders.filter(
      o => o.status === 'completed' && !o.isDeleted && !o.isArchived
    );

    const todayPaid     = paidOrders.filter(o => o.createdAt >= todayStart);
    const yesterdayPaid = paidOrders.filter(o => o.createdAt >= yesterdayStart && o.createdAt < todayStart);
    const monthPaid     = paidOrders.filter(o => o.createdAt >= monthStart);
    const lastMonthPaid = paidOrders.filter(o => o.createdAt >= lastMonthStart && o.createdAt < monthStart);

    const sum = (arr: Order[]) => arr.reduce((s, o) => s + o.totalAmount, 0);

    const todayRevenue     = sum(todayPaid);
    const yesterdayRevenue = sum(yesterdayPaid);
    const monthRevenue     = sum(monthPaid);
    const lastMonthRevenue = sum(lastMonthPaid);
    const allRevenue       = sum(paidOrders);

    const todayOrderCount     = todayPaid.length;
    const yesterdayOrderCount = yesterdayPaid.length;
    const monthOrderCount     = monthPaid.length;
    const lastMonthOrderCount = lastMonthPaid.length;
    const allOrderCount       = paidOrders.length;

    const todayAvg     = todayOrderCount     ? todayRevenue / todayOrderCount         : 0;
    const yesterdayAvg = yesterdayOrderCount ? yesterdayRevenue / yesterdayOrderCount : 0;
    const monthAvg     = monthOrderCount     ? monthRevenue / monthOrderCount         : 0;
    const lastMonthAvg = lastMonthOrderCount ? lastMonthRevenue / lastMonthOrderCount : 0;
    const allAvg       = allOrderCount       ? allRevenue / allOrderCount             : 0;

    // ── Product counts ─────────────────────────────────────────────────────
    const countItems = (arr: Order[]) => {
      const map: Record<string, number> = {};
      arr.forEach(o => o.items.forEach(it => { map[it.name] = (map[it.name] || 0) + it.quantity; }));
      return map;
    };
    const allProductCount     = countItems(paidOrders);
    const todayProductCount   = countItems(todayPaid);
    const monthProductCount   = countItems(monthPaid);

    const topProducts = Object.entries(allProductCount)
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const topSellerToday = Object.entries(todayProductCount)
      .sort((a, b) => b[1] - a[1])[0] ?? null;

    // ── Payment breakdown ──────────────────────────────────────────────────
    const makePaymentData = (arr: Order[]) => {
      const d = { cash: 0, upi: 0 };
      arr.forEach(o => { const m = o.paymentMethod; if (m === 'cash' || m === 'upi') d[m] += o.totalAmount; });
      return [{ name: 'Cash', value: d.cash }, { name: 'UPI', value: d.upi }];
    };
    const revenueByPayment =
      period === 'today' ? makePaymentData(todayPaid)
      : period === 'month' ? makePaymentData(monthPaid)
      : makePaymentData(paidOrders);

    // ── Hourly data (today) ────────────────────────────────────────────────
    const currentHour = now.getHours();
    const hourlyData = Array.from({ length: currentHour + 1 }, (_, h) => {
      const hStart = todayStart + h * 3600000;
      const hEnd = hStart + 3600000;
      const hOrders = todayPaid.filter(o => o.createdAt >= hStart && o.createdAt < hEnd);
      const label = h === 0 ? '12am' : h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h - 12}pm`;
      return { label, revenue: sum(hOrders), orders: hOrders.length };
    });

    // ── Daily data (this month) ────────────────────────────────────────────
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const monthlyData = Array.from({ length: daysInMonth }, (_, d) => {
      const dStart = new Date(now.getFullYear(), now.getMonth(), d + 1).getTime();
      const dEnd = dStart + 86400000;
      const dOrders = monthPaid.filter(o => o.createdAt >= dStart && o.createdAt < dEnd);
      return { label: `${d + 1}`, revenue: sum(dOrders), orders: dOrders.length };
    });

    // ── Monthly data (last 12 months) ──────────────────────────────────────
    const allTimeData = Array.from({ length: 12 }, (_, i) => {
      const mDate = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
      const mStart = mDate.getTime();
      const mEnd = new Date(mDate.getFullYear(), mDate.getMonth() + 1, 1).getTime();
      const mOrders = paidOrders.filter(o => o.createdAt >= mStart && o.createdAt < mEnd);
      return {
        label: mDate.toLocaleString('default', { month: 'short' }),
        revenue: sum(mOrders),
        orders: mOrders.length,
      };
    });

    // ── Product report table ───────────────────────────────────────────────
    const allProductNames = [...new Set([
      ...Object.keys(allProductCount),
      ...Object.keys(todayProductCount),
      ...Object.keys(monthProductCount),
    ])];
    const productReport = allProductNames.map(name => {
      const totalQty = allProductCount[name] || 0;
      const revenue = paidOrders
        .flatMap(o => o.items)
        .filter(it => it.name === name)
        .reduce((s, it) => s + it.price * it.quantity, 0);
      return {
        name,
        todayQty: todayProductCount[name] || 0,
        monthQty: monthProductCount[name] || 0,
        totalQty,
        revenue,
      };
    }).sort((a, b) => b.totalQty - a.totalQty);

    return {
      todayRevenue, yesterdayRevenue,
      monthRevenue, lastMonthRevenue,
      allRevenue,
      todayOrderCount, yesterdayOrderCount,
      monthOrderCount, lastMonthOrderCount,
      allOrderCount,
      todayAvg, yesterdayAvg,
      monthAvg, lastMonthAvg,
      allAvg,
      topProducts, topSellerToday,
      revenueByPayment,
      hourlyData, monthlyData, allTimeData,
      productReport,
      allProductCount,
    };
  }, [orders, period]);

  // ── Derived per-period values ──────────────────────────────────────────────
  const periodRevenue = period === 'today' ? analytics.todayRevenue : period === 'month' ? analytics.monthRevenue : analytics.allRevenue;
  const prevRevenue   = period === 'today' ? analytics.yesterdayRevenue : period === 'month' ? analytics.lastMonthRevenue : 0;
  const periodOrders  = period === 'today' ? analytics.todayOrderCount : period === 'month' ? analytics.monthOrderCount : analytics.allOrderCount;
  const prevOrders    = period === 'today' ? analytics.yesterdayOrderCount : period === 'month' ? analytics.lastMonthOrderCount : 0;
  const periodAvg     = period === 'today' ? analytics.todayAvg : period === 'month' ? analytics.monthAvg : analytics.allAvg;
  const prevAvg       = period === 'today' ? analytics.yesterdayAvg : period === 'month' ? analytics.lastMonthAvg : 0;
  const chartData     = period === 'today' ? analytics.hourlyData : period === 'month' ? analytics.monthlyData : analytics.allTimeData;
  const pieData       = analytics.revenueByPayment.filter(d => d.value > 0);
  const hasChart      = chartData.some(d => d.revenue > 0);
  const hasTopProducts = analytics.topProducts.length > 0;

  const revTrend = trendBadge(periodRevenue, prevRevenue);
  const ordTrend = trendBadge(periodOrders, prevOrders);
  const avgTrend = trendBadge(periodAvg, prevAvg);

  // ── POS State ──────────────────────────────────────────────────────────────
  const [posCart, setPosCart] = useState<CartItem[]>([]);
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posSearch, setPosSearch] = useState('');
  const [posCategory, setPosCategory] = useState<string>('All');
  const posCategories = ['All', ...Array.from(new Set(products.map(p => p.category)))];
  const filteredPosProducts = products.filter(p => {
    if (!p.available) return false;
    const matchesSearch = p.name.toLowerCase().includes(posSearch.toLowerCase()) || p.category.toLowerCase().includes(posSearch.toLowerCase());
    const matchesCategory = posCategory === 'All' || p.category === posCategory;
    return matchesSearch && matchesCategory;
  });

  // ── Menu State ─────────────────────────────────────────────────────────────
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCategory, setMenuCategory] = useState('All');
  const [menuSort, setMenuSort] = useState('name-asc');
  const filteredMenuProducts = useMemo(() => {
    let result = [...products];
    if (menuSearch) {
      const lower = menuSearch.toLowerCase();
      result = result.filter(p => p.name.toLowerCase().includes(lower) || p.category.toLowerCase().includes(lower));
    }
    if (menuCategory !== 'All') result = result.filter(p => p.category === menuCategory);
    result.sort((a, b) => {
      switch (menuSort) {
        case 'name-asc':   return a.name.localeCompare(b.name);
        case 'name-desc':  return b.name.localeCompare(a.name);
        case 'price-asc':  return a.price - b.price;
        case 'price-desc': return b.price - a.price;
        default:           return 0;
      }
    });
    return result;
  }, [products, menuSearch, menuCategory, menuSort]);

  // ── Product Form ───────────────────────────────────────────────────────────
  const [newProduct, setNewProduct] = useState<Partial<Product>>({
    name: '', description: '', price: 0, category: 'Coffee', imageUrl: '', available: true, variants: [],
  });
  const [tempVariant, setTempVariant] = useState<{ name: string; price: string }>({ name: '', price: '' });

  const handleAddVariant = () => {
    if (tempVariant.name && tempVariant.price) {
      setNewProduct(prev => ({
        ...prev,
        variants: [...(prev.variants || []), { id: uuidv4(), name: tempVariant.name, price: parseFloat(tempVariant.price) }],
      }));
      setTempVariant({ name: '', price: '' });
    }
  };
  const handleRemoveVariant = (i: number) => setNewProduct(prev => ({ ...prev, variants: prev.variants?.filter((_, idx) => idx !== i) }));
  const handleEditProduct = (product: Product) => { setNewProduct({ ...product }); setIsAddProductOpen(true); };
  const handleDeleteClick = (id: string) => { setProductToDelete(id); setDeleteDialogOpen(true); };
  const confirmDelete = () => {
    if (productToDelete) { onDeleteProduct(productToDelete); setDeleteDialogOpen(false); setProductToDelete(null); }
  };
  const handleQuickStockToggle = (product: Product) => {
    onUpdateProduct({ ...product, available: !product.available });
  };
  const handleSaveProduct = () => {
    if (newProduct.name && (newProduct.price || (newProduct.variants && newProduct.variants.length > 0))) {
      const p = { ...newProduct };
      if (p.variants?.length && !p.price) p.price = p.variants[0].price;
      onAddProduct(p as Product);
      setIsAddProductOpen(false);
      setNewProduct({ name: '', description: '', price: 0, category: 'Coffee', imageUrl: '', available: true, variants: [] });
    }
  };

  // ── Payment Flow ───────────────────────────────────────────────────────────
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [payingOrder, setPayingOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | null>(null);
  const handleInitiatePayment = (order: Order) => { setPayingOrder(order); setPaymentMethod(null); setPaymentDialogOpen(true); };
  const handleConfirmPayment = () => {
    if (payingOrder && paymentMethod) {
      if (onUpdateOrderPayment) onUpdateOrderPayment(payingOrder.id, paymentMethod, 'completed');
      else onUpdateOrderStatus(payingOrder.id, 'completed');
      setPaymentDialogOpen(false); setPayingOrder(null); setPaymentMethod(null);
    }
  };

  // ── POS handlers ──────────────────────────────────────────────────────────
  const handlePosAddToCart = (product: Product, variant?: ProductVariant) => {
    setPosCart(prev => {
      const id = variant ? `${product.id}-${variant.id}` : product.id;
      const price = variant ? variant.price : product.price;
      const existing = prev.find(item => item.id === id);
      if (existing) return prev.map(item => item.id === id ? { ...item, quantity: item.quantity + 1 } : item);
      return [...prev, { ...product, id, price, selectedVariant: variant, quantity: 1 }];
    });
  };
  const handlePosUpdateQuantity = (id: string, delta: number) =>
    setPosCart(prev => prev.map(item => item.id === id ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item).filter(item => item.quantity > 0));
  const handlePosSubmitOrder = async () => {
    if (!onCreateOrder || posCart.length === 0) return;
    setIsPosSubmitting(true);
    try {
      const total = posCart.reduce((acc, item) => acc + item.price * item.quantity, 0);
      await onCreateOrder(posCustomerName.trim() || 'Walk-in Customer', posCart, total);
      setPosCart([]); setPosCustomerName(''); setPosSearch('');
    } catch (_) {} finally { setIsPosSubmitting(false); }
  };
  const handleUpdateStatusWrapper = async (id: string, status: OrderStatus) => {
    setProcessingOrderId(id);
    try { await onUpdateOrderStatus(id, status); } finally { setProcessingOrderId(null); }
  };
  const handleCancelClick = (orderId: string) => { setOrderToCancelId(orderId); setCancelOrderDialogOpen(true); };

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-zinc-50">
      <div className="max-w-[1400px] mx-auto p-4 sm:p-6 lg:p-8">

        {/* ── Dashboard Header ─────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8"
        >
          <div className="flex items-center gap-4">
            <div className="size-12 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-700 flex items-center justify-center shadow-lg shadow-orange-200">
              <Coffee className="size-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-stone-900" style={{ fontSize: '1.4rem' }}>Alpha Order</h1>
              <p className="text-stone-400 text-sm">
                {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {onRefresh && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-stone-200 rounded-xl text-stone-600 hover:bg-stone-50 transition-colors text-sm font-medium shadow-sm"
              >
                <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? 'Syncing...' : 'Sync Now'}
              </motion.button>
            )}
            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium shadow-sm ${isOnline ? 'bg-white border-stone-200 text-stone-600' : 'bg-red-50 border-red-200 text-red-600'}`}>
              <span className={`h-2 w-2 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
              {isOnline ? 'Online' : 'Offline'}
            </div>
          </div>
        </motion.div>

        {/* ── Main Tabs ─────────────────────────────────────────────────────── */}
        <Tabs defaultValue="overview" className="w-full space-y-6">
          <TabsList className="flex w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-white border border-stone-100 rounded-2xl p-1 shadow-sm h-auto gap-1">
            {(['overview','orders','pos','products','history','archive','config'] as const).map(tab => (
              <TabsTrigger key={tab} value={tab} className="rounded-xl flex-1 whitespace-nowrap py-2 capitalize data-[state=active]:bg-orange-600 data-[state=active]:text-white data-[state=active]:shadow-md transition-all">
                {tab === 'pos' ? 'Point of Sale' : tab === 'overview' ? 'Overview' : tab === 'config' ? 'Config' : tab.charAt(0).toUpperCase() + tab.slice(1)}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* ════════════════════════════════════════════════════════════════
              OVERVIEW TAB
          ════════════════════════════════════════════════════════════════ */}
          <TabsContent value="overview" className="space-y-6">

            {/* ── Period Selector ──────────────────────────────────────────── */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center bg-white border border-stone-200 rounded-xl p-1 shadow-sm gap-1">
                {([
                  { key: 'today', label: 'Today', icon: <CalendarDays className="size-3.5" /> },
                  { key: 'month', label: 'This Month', icon: <BarChart2 className="size-3.5" /> },
                  { key: 'all',   label: 'All Time',   icon: <TrendingUp className="size-3.5" /> },
                ] as { key: Period; label: string; icon: React.ReactNode }[]).map(({ key, label, icon }) => (
                  <button
                    key={key}
                    onClick={() => setPeriod(key)}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                      period === key
                        ? 'bg-orange-600 text-white shadow-md'
                        : 'text-stone-500 hover:text-stone-800 hover:bg-stone-50'
                    }`}
                  >
                    {icon} {label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-stone-400 italic">Revenue counts only after payment is confirmed</p>
            </div>

            {/* ── KPI Cards ────────────────────────────────────────────────── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Revenue */}
              <motion.div
                key={`rev-${period}`}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0 }}
              >
                <Card className="bg-white border-stone-100 rounded-2xl shadow-sm overflow-hidden relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-orange-50/60 to-transparent pointer-events-none" />
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="size-9 rounded-xl bg-orange-100 flex items-center justify-center">
                        <IndianRupee className="size-4 text-orange-600" />
                      </div>
                      {revTrend && (
                        <span className={`flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-full ${revTrend.color}`}>
                          {revTrend.icon}{revTrend.label}
                        </span>
                      )}
                    </div>
                    <p className="text-2xl font-bold text-stone-900 tracking-tight">{fmt(periodRevenue)}</p>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {period === 'today' ? "Today's Revenue" : period === 'month' ? 'Monthly Revenue' : 'All-Time Revenue'}
                    </p>
                    {period !== 'all' && (
                      <p className="text-xs text-stone-400 mt-1">
                        vs {fmt(prevRevenue)} {period === 'today' ? 'yesterday' : 'last month'}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Orders */}
              <motion.div
                key={`ord-${period}`}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.05 }}
              >
                <Card className="bg-white border-stone-100 rounded-2xl shadow-sm overflow-hidden relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 to-transparent pointer-events-none" />
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="size-9 rounded-xl bg-blue-100 flex items-center justify-center">
                        <ShoppingBagIcon className="size-4 text-blue-600" />
                      </div>
                      {ordTrend && (
                        <span className={`flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-full ${ordTrend.color}`}>
                          {ordTrend.icon}{ordTrend.label}
                        </span>
                      )}
                    </div>
                    <p className="text-2xl font-bold text-stone-900 tracking-tight">{periodOrders}</p>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {period === 'today' ? "Today's Orders" : period === 'month' ? 'Monthly Orders' : 'Total Orders'}
                    </p>
                    {period !== 'all' && (
                      <p className="text-xs text-stone-400 mt-1">
                        vs {prevOrders} {period === 'today' ? 'yesterday' : 'last month'}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Avg Order Value */}
              <motion.div
                key={`avg-${period}`}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
              >
                <Card className="bg-white border-stone-100 rounded-2xl shadow-sm overflow-hidden relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/50 to-transparent pointer-events-none" />
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="size-9 rounded-xl bg-emerald-100 flex items-center justify-center">
                        <TrendingUp className="size-4 text-emerald-600" />
                      </div>
                      {avgTrend && (
                        <span className={`flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-full ${avgTrend.color}`}>
                          {avgTrend.icon}{avgTrend.label}
                        </span>
                      )}
                    </div>
                    <p className="text-2xl font-bold text-stone-900 tracking-tight">{fmt(periodAvg)}</p>
                    <p className="text-xs text-stone-500 mt-0.5">Avg Order Value</p>
                    {period !== 'all' && (
                      <p className="text-xs text-stone-400 mt-1">
                        vs {fmt(prevAvg)} {period === 'today' ? 'yesterday' : 'last month'}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Top Seller Today */}
              <motion.div
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.15 }}
              >
                <Card className="bg-gradient-to-br from-orange-600 to-orange-700 border-0 rounded-2xl shadow-md shadow-orange-200 overflow-hidden relative">
                  <div className="absolute top-0 right-0 size-24 rounded-full bg-white/10 -translate-y-8 translate-x-8 pointer-events-none" />
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="size-9 rounded-xl bg-white/20 flex items-center justify-center">
                        <Flame className="size-4 text-white" />
                      </div>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white/20 text-white">Today</span>
                    </div>
                    {analytics.topSellerToday ? (
                      <>
                        <p className="text-2xl font-bold text-white tracking-tight truncate">{analytics.topSellerToday[0]}</p>
                        <p className="text-xs text-orange-200 mt-0.5">{analytics.topSellerToday[1]} units sold today</p>
                      </>
                    ) : (
                      <>
                        <p className="text-lg font-bold text-white/70">No sales yet</p>
                        <p className="text-xs text-orange-200 mt-0.5">Top seller will appear here</p>
                      </>
                    )}
                    <p className="text-xs text-orange-300 mt-1">🏆 Top Seller</p>
                  </CardContent>
                </Card>
              </motion.div>
            </div>

            {/* ── Revenue Trend Chart ───────────────────────────────────────── */}
            <Card className="bg-white border-stone-100 rounded-2xl shadow-sm">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Revenue Trend</CardTitle>
                    <CardDescription>
                      {period === 'today'
                        ? 'Hourly breakdown for today'
                        : period === 'month'
                        ? `Daily breakdown for ${new Date().toLocaleString('default', { month: 'long' })}`
                        : 'Monthly breakdown — last 12 months'}
                    </CardDescription>
                  </div>
                  <div className="bg-orange-50 text-orange-700 px-3 py-1 rounded-xl text-sm font-semibold border border-orange-100">
                    {fmt(periodRevenue)} total
                  </div>
                </div>
              </CardHeader>
              <CardContent className="h-[260px] pt-2">
                {!hasChart ? (
                  <div className="h-full flex flex-col items-center justify-center text-stone-400 gap-2">
                    <TrendingUp className="size-10 text-stone-200" />
                    <p className="text-sm">No revenue data for this period</p>
                  </div>
                ) : (
                  <SvgAreaChart data={chartData} period={period} />
                )}
              </CardContent>
            </Card>

            {/* ── Payment Breakdown + Top Products ─────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Donut */}
              <Card className="bg-white border-stone-100 rounded-2xl shadow-sm">
                <CardHeader>
                  <CardTitle>Payment Breakdown</CardTitle>
                  <CardDescription>
                    {period === 'today' ? "Today's" : period === 'month' ? "This month's" : 'All-time'} Cash vs UPI split
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-[280px]">
                  {pieData.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-stone-400 gap-2">
                      <IndianRupee className="size-10 text-stone-200" />
                      <p className="text-sm">No payment data yet</p>
                    </div>
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height="88%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            cx="50%"
                            cy="50%"
                            outerRadius={90}
                            innerRadius={50}
                            dataKey="value"
                            nameKey="name"
                            paddingAngle={4}
                            isAnimationActive={false}
                          >
                            {pieData.map((entry, index) => (
                              <Cell key={`pie-cell-${entry.name}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value: number) => [`₹${value.toFixed(2)}`, 'Revenue']} contentStyle={{ background: '#18181b', border: 'none', borderRadius: 10, color: '#fff', fontSize: 13 }} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="flex justify-center gap-5 pt-1">
                        {pieData.map((entry, index) => (
                          <div key={`legend-${entry.name}`} className="flex items-center gap-1.5 text-sm text-stone-600">
                            <span className="size-3 rounded-full inline-block shrink-0" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} />
                            <span>{entry.name}</span>
                            <span className="font-semibold text-stone-800">₹{entry.value.toFixed(0)}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Top Products Bar */}
              <Card className="bg-white border-stone-100 rounded-2xl shadow-sm">
                <CardHeader>
                  <CardTitle>Top Selling Products</CardTitle>
                  <CardDescription>All-time best sellers by units sold</CardDescription>
                </CardHeader>
                <CardContent className="h-[280px]">
                  {!hasTopProducts ? (
                    <div className="h-full flex flex-col items-center justify-center text-stone-400 gap-2">
                      <Package className="size-10 text-stone-200" />
                      <p className="text-sm">No sales data yet</p>
                    </div>
                  ) : (
                    <HBarChart data={analytics.topProducts} />
                  )}
                </CardContent>
              </Card>
            </div>

            {/* ── Product Sales Report Table ────────────────────────────────── */}
            <Card className="bg-white border-stone-100 rounded-2xl shadow-sm">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-xl bg-orange-100 flex items-center justify-center">
                    <Trophy className="size-4 text-orange-600" />
                  </div>
                  <div>
                    <CardTitle>Product Sales Report</CardTitle>
                    <CardDescription>Units sold and revenue contribution per product (paid orders only)</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {analytics.productReport.length === 0 ? (
                  <div className="py-12 flex flex-col items-center text-stone-400 gap-2">
                    <Package className="size-10 text-stone-200" />
                    <p className="text-sm">No product sales yet</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-stone-100 bg-stone-50/60">
                          <th className="text-left px-6 py-3 text-xs font-semibold text-stone-400 uppercase tracking-wider">#</th>
                          <th className="text-left px-4 py-3 text-xs font-semibold text-stone-400 uppercase tracking-wider">Product</th>
                          <th className="text-center px-4 py-3 text-xs font-semibold text-stone-400 uppercase tracking-wider">Today</th>
                          <th className="text-center px-4 py-3 text-xs font-semibold text-stone-400 uppercase tracking-wider">This Month</th>
                          <th className="text-center px-4 py-3 text-xs font-semibold text-stone-400 uppercase tracking-wider">All Time</th>
                          <th className="text-right px-6 py-3 text-xs font-semibold text-stone-400 uppercase tracking-wider">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analytics.productReport.map((row, i) => (
                          <tr key={row.name} className="border-b border-stone-50 hover:bg-orange-50/30 transition-colors">
                            <td className="px-6 py-3.5">
                              {i === 0 ? (
                                <span className="text-base">🥇</span>
                              ) : i === 1 ? (
                                <span className="text-base">🥈</span>
                              ) : i === 2 ? (
                                <span className="text-base">🥉</span>
                              ) : (
                                <span className="text-stone-400 font-mono text-xs">{i + 1}</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-stone-900">{row.name}</span>
                                {row.todayQty > 0 && (
                                  <span className="flex items-center gap-0.5 text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded-full font-medium">
                                    <Flame className="size-2.5" />{row.todayQty} today
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span className={`font-semibold ${row.todayQty > 0 ? 'text-orange-600' : 'text-stone-300'}`}>
                                {row.todayQty > 0 ? row.todayQty : '—'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span className={`font-semibold ${row.monthQty > 0 ? 'text-blue-600' : 'text-stone-300'}`}>
                                {row.monthQty > 0 ? row.monthQty : '—'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span className="font-bold text-stone-800">{row.totalQty}</span>
                            </td>
                            <td className="px-6 py-3.5 text-right">
                              <span className="font-semibold text-stone-700">₹{row.revenue.toFixed(0)}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ════════════════════════════════════════════════════════════════
              ORDERS TAB
          ════════════════════════════════════════════════════════════════ */}
          <TabsContent value="orders" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Card className="bg-white border-stone-100 rounded-2xl overflow-hidden shadow-sm">
                <CardHeader className="pb-3 bg-amber-50 border-b border-amber-100">
                  <CardTitle className="flex items-center gap-2 text-amber-800">
                    <Clock className="size-5 text-amber-500" /> Incoming
                    <span className="ml-auto bg-amber-200 text-amber-800 rounded-full px-2 py-0.5 text-xs font-bold">{orders.filter(o => o.status === 'pending').length}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[60vh] pr-4">
                    <div className="space-y-3">
                      {orders.filter(o => o.status === 'pending').map(order => (
                        <OrderCard key={order.id} order={order} onUpdateStatus={handleUpdateStatusWrapper} processingOrderId={processingOrderId} onCancelClick={handleCancelClick} />
                      ))}
                      {orders.filter(o => o.status === 'pending').length === 0 && <div className="text-center py-10 text-stone-400 italic">No pending orders</div>}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              <Card className="bg-white border-stone-100 rounded-2xl overflow-hidden shadow-sm">
                <CardHeader className="pb-3 bg-blue-50 border-b border-blue-100">
                  <CardTitle className="flex items-center gap-2 text-blue-800">
                    <Coffee className="size-5 text-blue-500" /> Preparing
                    <span className="ml-auto bg-blue-200 text-blue-800 rounded-full px-2 py-0.5 text-xs font-bold">{orders.filter(o => o.status === 'preparing').length}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[60vh] pr-4">
                    <div className="space-y-3">
                      {orders.filter(o => o.status === 'preparing').map(order => (
                        <OrderCard key={order.id} order={order} onUpdateStatus={handleUpdateStatusWrapper} processingOrderId={processingOrderId} onCancelClick={handleCancelClick} />
                      ))}
                      {orders.filter(o => o.status === 'preparing').length === 0 && <div className="text-center py-10 text-stone-400 italic">Kitchen is clear</div>}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              <Card className="bg-white border-stone-100 rounded-2xl overflow-hidden shadow-sm">
                <CardHeader className="pb-3 bg-emerald-50 border-b border-emerald-100">
                  <CardTitle className="flex items-center gap-2 text-emerald-800">
                    <CheckCircle className="size-5 text-emerald-500" /> Ready for Pickup
                    <span className="ml-auto bg-emerald-200 text-emerald-800 rounded-full px-2 py-0.5 text-xs font-bold">{orders.filter(o => o.status === 'ready').length}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[60vh] pr-4">
                    <div className="space-y-3">
                      {orders.filter(o => o.status === 'ready').map(order => (
                        <OrderCard key={order.id} order={order} onUpdateStatus={handleUpdateStatusWrapper} onInitiatePayment={handleInitiatePayment} processingOrderId={processingOrderId} onCancelClick={handleCancelClick} />
                      ))}
                      {orders.filter(o => o.status === 'ready').length === 0 && <div className="text-center py-10 text-stone-400 italic">No orders ready</div>}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ════════════════════════════════════════════════════════════════
              POS TAB
          ════════════════════════════════════════════════════════════════ */}
          <TabsContent value="pos">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-200px)]">
              <div className="lg:col-span-2 space-y-4 h-full flex flex-col">
                <Card className="flex-1 flex flex-col overflow-hidden">
                  <CardHeader className="pb-4 space-y-4">
                    <div><CardTitle>Available Products</CardTitle><CardDescription>Select items to add to the order</CardDescription></div>
                    <div className="flex gap-3">
                      <div className="relative flex-1">
                        <Search className="absolute left-2.5 top-2.5 size-4 text-stone-400" />
                        <Input placeholder="Search products..." className="pl-9 bg-stone-50" value={posSearch} onChange={e => setPosSearch(e.target.value)} />
                      </div>
                      <Select value={posCategory} onValueChange={setPosCategory}>
                        <SelectTrigger className="w-[140px] bg-stone-50"><SelectValue placeholder="Category" /></SelectTrigger>
                        <SelectContent>{posCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-hidden p-0">
                    <ScrollArea className="h-full">
                      <div className="p-6 grid grid-cols-2 md:grid-cols-3 gap-4">
                        {filteredPosProducts.map(product => (
                          <div key={product.id} className="border border-stone-200 rounded-lg p-3 hover:border-amber-500 hover:bg-amber-50 transition-all flex flex-col gap-2">
                            <div className="aspect-square rounded-md overflow-hidden bg-stone-100">
                              <ImageWithFallback src={product.imageUrl} alt={product.name} className="size-full object-cover" />
                            </div>
                            <div>
                              <h4 className="font-medium text-sm line-clamp-1">{product.name}</h4>
                              {(!product.variants || product.variants.length === 0) && <p className="text-stone-500 text-sm">₹{product.price.toFixed(2)}</p>}
                            </div>
                            {product.variants && product.variants.length > 0 ? (
                              <div className="mt-auto">
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="outline" size="sm" className="w-full justify-between">Select Option <ChevronDown className="size-3 opacity-50" /></Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent className="w-48">
                                    {product.variants.map(variant => (
                                      <DropdownMenuItem key={variant.id} onClick={() => handlePosAddToCart(product, variant)} className="cursor-pointer flex justify-between">
                                        <span>{variant.name}</span><span>₹{variant.price.toFixed(2)}</span>
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            ) : (
                              <Button size="sm" variant="secondary" className="w-full mt-auto" onClick={() => handlePosAddToCart(product)}>Add</Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </div>

              <div className="h-full flex flex-col">
                <Card className="flex-1 flex flex-col overflow-hidden bg-white border-orange-100 rounded-2xl shadow-sm">
                  <CardHeader className="bg-gradient-to-br from-orange-50 to-amber-50 pb-4 border-b border-orange-100">
                    <CardTitle className="flex items-center gap-2 text-orange-900"><ShoppingCart className="size-5 text-orange-600" /> Current Order</CardTitle>
                    <div className="pt-2">
                      <Input id="pos-customer" placeholder="Customer Name / Table #" className="bg-white" value={posCustomerName} onChange={e => setPosCustomerName(e.target.value)} />
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-hidden p-0">
                    {posCart.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-stone-400 p-6 text-center">
                        <Package className="size-12 mb-2 opacity-20" /><p>Select items from the menu to build an order</p>
                      </div>
                    ) : (
                      <ScrollArea className="h-full">
                        <div className="p-4 space-y-3">
                          {posCart.map(item => (
                            <div key={item.id} className="flex items-center justify-between gap-3 bg-stone-50 p-2 rounded-lg border border-stone-100">
                              <div className="flex-1">
                                <div className="font-medium text-sm">{item.name}{item.selectedVariant && <span className="text-stone-500 font-normal"> ({item.selectedVariant.name})</span>}</div>
                                <div className="text-xs text-stone-500">₹{item.price.toFixed(2)} x {item.quantity}</div>
                              </div>
                              <div className="flex items-center gap-1">
                                <Button size="icon" variant="ghost" className="size-7" onClick={() => handlePosUpdateQuantity(item.id, -1)}><Minus className="size-3" /></Button>
                                <span className="w-4 text-center text-sm font-medium">{item.quantity}</span>
                                <Button size="icon" variant="ghost" className="size-7" onClick={() => handlePosUpdateQuantity(item.id, 1)}><Plus className="size-3" /></Button>
                              </div>
                              <div className="font-bold text-sm w-14 text-right">₹{(item.price * item.quantity).toFixed(2)}</div>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    )}
                  </CardContent>
                  <CardFooter className="bg-stone-50 border-t border-stone-200 p-4 flex flex-col gap-4">
                    <div className="flex justify-between w-full text-lg font-bold text-stone-800">
                      <span>Total</span><span>₹{posCart.reduce((acc, item) => acc + item.price * item.quantity, 0).toFixed(2)}</span>
                    </div>
                    <Button className="w-full bg-amber-600 hover:bg-amber-700 text-white h-12 text-lg" disabled={posCart.length === 0 || isPosSubmitting} onClick={handlePosSubmitOrder}>
                      {isPosSubmitting ? <><Loader2 className="mr-2 size-5 animate-spin" /> Placing Order...</> : 'Create Order'}
                    </Button>
                  </CardFooter>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* ════════════════════════════════════════════════════════════════
              PRODUCTS TAB
          ════════════════════════════════════════════════════════════════ */}
          <TabsContent value="products">
            <Card>
              <CardHeader className="space-y-4">
                <div className="flex flex-row items-center justify-between">
                  <div><CardTitle>Menu Items</CardTitle><CardDescription>Manage your cafe's offerings.</CardDescription></div>
                  <Button className="bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { setNewProduct({ name: '', description: '', price: 0, category: 'Coffee', imageUrl: '', available: true, variants: [] }); setIsAddProductOpen(true); }}>
                    <Plus className="mr-2 size-4" /> Add Product
                  </Button>
                </div>
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-2.5 size-4 text-stone-400" />
                    <Input placeholder="Search menu..." className="pl-9 bg-stone-50" value={menuSearch} onChange={e => setMenuSearch(e.target.value)} />
                  </div>
                  <div className="flex gap-2">
                    <Select value={menuCategory} onValueChange={setMenuCategory}>
                      <SelectTrigger className="w-[140px] bg-stone-50"><SelectValue placeholder="Category" /></SelectTrigger>
                      <SelectContent>{posCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                    <Select value={menuSort} onValueChange={setMenuSort}>
                      <SelectTrigger className="w-[140px] bg-stone-50"><SelectValue placeholder="Sort By" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="name-asc">Name (A-Z)</SelectItem>
                        <SelectItem value="name-desc">Name (Z-A)</SelectItem>
                        <SelectItem value="price-asc">Price (Low-High)</SelectItem>
                        <SelectItem value="price-desc">Price (High-Low)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Dialog open={isAddProductOpen} onOpenChange={setIsAddProductOpen}>
                  <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                      <DialogTitle>{newProduct.id ? 'Edit Product' : 'Add New Product'}</DialogTitle>
                      <DialogDescription>{newProduct.id ? 'Update details for this product.' : 'Create a new item for your menu.'} Click save when done.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="name" className="text-right">Name</Label>
                        <Input id="name" value={newProduct.name} onChange={e => setNewProduct({ ...newProduct, name: e.target.value })} className="col-span-3" />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="price" className="text-right">Price (₹)</Label>
                        <Input id="price" type="number" step="0.50" value={Number.isNaN(newProduct.price) ? '' : newProduct.price} onChange={e => setNewProduct({ ...newProduct, price: parseFloat(e.target.value) })} className="col-span-3" />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="category" className="text-right">Category</Label>
                        <Input id="category" value={newProduct.category} onChange={e => setNewProduct({ ...newProduct, category: e.target.value })} className="col-span-3" placeholder="e.g. Coffee, Pastry" />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="description" className="text-right">Desc</Label>
                        <Textarea id="description" value={newProduct.description} onChange={e => setNewProduct({ ...newProduct, description: e.target.value })} className="col-span-3" />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="image" className="text-right">Image URL</Label>
                        <Input id="image" value={newProduct.imageUrl} onChange={e => setNewProduct({ ...newProduct, imageUrl: e.target.value })} className="col-span-3" placeholder="https://..." />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="available" className="text-right">Available</Label>
                        <div className="col-span-3 flex items-center space-x-2">
                          <Switch id="available" checked={newProduct.available} onCheckedChange={checked => setNewProduct({ ...newProduct, available: checked })} />
                          <Label htmlFor="available">{newProduct.available ? 'In Stock' : 'Out of Stock'}</Label>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 items-start gap-4 border-t pt-4 border-stone-100">
                        <Label className="text-right pt-2">Variants</Label>
                        <div className="col-span-3 space-y-2">
                          <div className="flex gap-2">
                            <Input placeholder="Size/Name" value={tempVariant.name} onChange={e => setTempVariant({ ...tempVariant, name: e.target.value })} className="h-8" />
                            <Input type="number" placeholder="Price" className="w-24 h-8" value={tempVariant.price} onChange={e => setTempVariant({ ...tempVariant, price: e.target.value })} />
                            <Button type="button" variant="secondary" size="sm" onClick={handleAddVariant} className="h-8">Add</Button>
                          </div>
                          <div className="space-y-1">
                            {newProduct.variants?.map((v, i) => (
                              <div key={i} className="flex items-center justify-between bg-stone-50 p-2 rounded text-sm border border-stone-100">
                                <span>{v.name} — ₹{v.price.toFixed(2)}</span>
                                <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-stone-400 hover:text-red-500" onClick={() => handleRemoveVariant(i)}><X className="size-3" /></Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit" onClick={handleSaveProduct} className="bg-amber-600 hover:bg-amber-700">Save Product</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Image</TableHead><TableHead>Name</TableHead><TableHead>Category</TableHead>
                      <TableHead>Price</TableHead><TableHead>Units Sold</TableHead><TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMenuProducts.length === 0 && (
                      <TableRow><TableCell colSpan={7} className="h-24 text-center text-stone-500">No products found matching your filters.</TableCell></TableRow>
                    )}
                    {filteredMenuProducts.map(product => (
                      <TableRow key={product.id}>
                        <TableCell><div className="size-12 rounded-md overflow-hidden bg-stone-100"><ImageWithFallback src={product.imageUrl} alt={product.name} className="size-full object-cover" /></div></TableCell>
                        <TableCell className="font-medium">{product.name}</TableCell>
                        <TableCell>{product.category}</TableCell>
                        <TableCell>
                          {product.variants && product.variants.length > 0 ? (
                            <div className="flex flex-col gap-1">
                              {product.variants.map(v => (
                                <div key={v.id} className="text-xs text-stone-600 flex justify-between min-w-[120px]">
                                  <span>{v.name}</span><span className="font-mono">₹{v.price.toFixed(2)}</span>
                                </div>
                              ))}
                            </div>
                          ) : `₹${product.price.toFixed(2)}`}
                        </TableCell>
                        <TableCell className="text-stone-600 font-medium">{analytics.allProductCount[product.name] || 0}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                             <Switch
                               id={`stock-${product.id}`}
                               checked={product.available}
                               onCheckedChange={() => handleQuickStockToggle(product)}
                               className="data-[state=checked]:bg-green-500 data-[state=unchecked]:bg-red-400"
                             />
                             {product.available
                               ? <Badge className="bg-green-100 text-green-800 hover:bg-green-100 select-none">In Stock</Badge>
                               : <Badge className="bg-red-100 text-red-700 hover:bg-red-100 border border-red-200 select-none">Out of Stock</Badge>
                             }
                           </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" className="text-stone-500 hover:text-stone-800 hover:bg-stone-100" onClick={() => handleEditProduct(product)}><Edit className="size-4" /></Button>
                            <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-700 hover:bg-red-50" onClick={() => handleDeleteClick(product.id)}><Trash2 className="size-4" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ════════════════════════════════════════════════════════════════
              HISTORY TAB
          ════════════════════════════════════════════════════════════════ */}
          <TabsContent value="history">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div><CardTitle>Order History</CardTitle><CardDescription>View past completed and cancelled orders</CardDescription></div>
                {onDeleteAllOrders && (
                  <Button variant="destructive" size="sm" onClick={() => setHistoryDeleteDialogOpen(true)} disabled={isClearingHistory}>
                    {isClearingHistory ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Trash2 className="mr-2 size-4" />} Clear All History
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order ID</TableHead><TableHead>Date</TableHead><TableHead>Customer</TableHead>
                      <TableHead>Items</TableHead><TableHead>Total</TableHead><TableHead>Payment</TableHead>
                      <TableHead>Status</TableHead><TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.filter(o => ['completed', 'cancelled'].includes(o.status) && !o.isArchived && !o.isDeleted).map(order => (
                      <TableRow key={order.id}>
                        <TableCell className="font-mono text-xs">#{order.id.slice(0, 6)}</TableCell>
                        <TableCell>{new Date(order.createdAt).toLocaleString()}</TableCell>
                        <TableCell>{order.customerName || 'Walk-in'}</TableCell>
                        <TableCell className="max-w-[200px] truncate" title={order.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}>
                          {order.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                        </TableCell>
                        <TableCell>₹{order.totalAmount.toFixed(2)}</TableCell>
                        <TableCell className="capitalize">{order.paymentMethod === 'pending' ? '-' : order.paymentMethod}</TableCell>
                        <TableCell><Badge variant={order.status === 'completed' ? 'default' : 'destructive'}>{order.status}</Badge></TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => { if (onArchiveOrder) onArchiveOrder(order.id); else onUpdateOrderStatus(order.id, 'archived'); }} title="Archive Order">
                            <Archive className="size-4 text-stone-400 hover:text-stone-600" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {orders.filter(o => ['completed', 'cancelled'].includes(o.status) && !o.isArchived && !o.isDeleted).length === 0 && (
                      <TableRow><TableCell colSpan={8} className="h-24 text-center text-stone-500">No order history available</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ════════════════════════════════════════════════════════════════
              ARCHIVE TAB
          ════════════════════════════════════════════════════════════════ */}
          <TabsContent value="archive">
            <Card>
              <CardHeader>
                <CardTitle>Archived Orders</CardTitle>
                <CardDescription>Orders are automatically deleted after 30 days in archive.</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order ID</TableHead><TableHead>Archived Date</TableHead><TableHead>Original Date</TableHead>
                      <TableHead>Customer</TableHead><TableHead>Total</TableHead><TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.filter(o => o.isArchived && !o.isDeleted).map(order => (
                      <TableRow key={order.id}>
                        <TableCell className="font-mono text-xs">#{order.id.slice(0, 6)}</TableCell>
                        <TableCell>{order.archivedAt ? new Date(order.archivedAt).toLocaleDateString() : '-'}</TableCell>
                        <TableCell>{new Date(order.createdAt).toLocaleDateString()}</TableCell>
                        <TableCell>{order.customerName || 'Walk-in'}</TableCell>
                        <TableCell>₹{order.totalAmount.toFixed(2)}</TableCell>
                        <TableCell><Badge variant="secondary" className="bg-stone-200 text-stone-600">{order.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                    {orders.filter(o => o.isArchived && !o.isDeleted).length === 0 && (
                      <TableRow><TableCell colSpan={6} className="h-24 text-center text-stone-500">No archived orders</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ════════════════════════════════════════════════════════════════
              CONFIG TAB — Firebase Setup & Security Rules
          ════════════════════════════════════════════════════════════════ */}
          <TabsContent value="config" className="space-y-6">
            <FirebaseConfigPanel />
          </TabsContent>

        </Tabs>

        {/* ── Payment Dialog ─────────────────────────────────────────────────── */}
        <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
          <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle>Payment for Order #{payingOrder?.id.slice(0, 6)}</DialogTitle>
              <DialogDescription>Total: <span className="font-bold text-stone-900">₹{payingOrder?.totalAmount.toFixed(2)}</span>. Select payment method.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              {!paymentMethod ? (
                <div className="grid grid-cols-2 gap-4">
                  <Button variant="outline" className="h-24 flex flex-col gap-2 border-2 hover:border-green-600 hover:bg-green-50" onClick={() => setPaymentMethod('cash')}>
                    <span className="text-2xl">💵</span><span className="font-bold">Cash</span>
                  </Button>
                  <Button variant="outline" className="h-24 flex flex-col gap-2 border-2 hover:border-blue-600 hover:bg-blue-50" onClick={() => setPaymentMethod('upi')}>
                    <span className="text-2xl">📱</span><span className="font-bold">UPI</span>
                  </Button>
                </div>
              ) : paymentMethod === 'cash' ? (
                <div className="text-center py-4">
                  <div className="bg-green-100 p-4 rounded-full size-16 mx-auto flex items-center justify-center mb-4"><span className="text-2xl">💵</span></div>
                  <h3 className="font-bold text-lg mb-2">Collect Cash</h3>
                  <p className="text-stone-600">Please collect <span className="font-bold">₹{payingOrder?.totalAmount.toFixed(2)}</span> from the customer.</p>
                </div>
              ) : (
                <div className="text-center py-2">
                  <div className="bg-white border border-stone-200 rounded-lg p-4 mb-4 inline-block">
                    <ImageWithFallback src={upiQrCode} alt="UPI QR Code" className="size-48 object-contain" />
                  </div>
                  <h3 className="font-bold text-lg mb-1">Scan to Pay</h3>
                  <p className="text-stone-600 text-sm">Ask customer to scan the QR code</p>
                </div>
              )}
            </div>
            <DialogFooter className="sm:justify-between">
              {paymentMethod ? (
                <><Button variant="ghost" onClick={() => setPaymentMethod(null)}>Back</Button><Button className="bg-green-600 hover:bg-green-700 text-white" onClick={handleConfirmPayment}>Mark as Paid</Button></>
              ) : (
                <Button variant="ghost" onClick={() => setPaymentDialogOpen(false)}>Cancel</Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ── Cancel Order Alert ─────────────────────────────────────────────── */}
        <AlertDialog open={cancelOrderDialogOpen} onOpenChange={setCancelOrderDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel Order?</AlertDialogTitle>
              <AlertDialogDescription>Are you sure you want to cancel this order? This action cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>No, Keep Order</AlertDialogCancel>
              <AlertDialogAction className="bg-red-600 hover:bg-red-700 text-white" onClick={async e => {
                if (orderToCancelId) {
                  e.preventDefault(); setProcessingOrderId(orderToCancelId);
                  await onUpdateOrderStatus(orderToCancelId, 'cancelled');
                  setProcessingOrderId(null); setOrderToCancelId(null); setCancelOrderDialogOpen(false);
                }
              }}>Yes, Cancel Order</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ── Delete Product Alert ───────────────────────────────────────────── */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>This will permanently delete the product from your menu.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700 text-white">Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ── Clear History Alert ────────────────────────────────────────────── */}
        <AlertDialog open={historyDeleteDialogOpen} onOpenChange={setHistoryDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Clear All Order History?</AlertDialogTitle>
              <AlertDialogDescription>This will permanently delete ALL completed/cancelled orders. This action cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={async e => {
                if (onDeleteAllOrders) { e.preventDefault(); setIsClearingHistory(true); await onDeleteAllOrders(); setIsClearingHistory(false); setHistoryDeleteDialogOpen(false); }
              }} className="bg-red-600 hover:bg-red-700 text-white">
                {isClearingHistory ? <Loader2 className="mr-2 size-4 animate-spin" /> : null} Yes, Clear All
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// FirebaseConfigPanel
// ─────────────────────────────────────────────────────────────────────────────
const FIREBASE_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // ── Helper: is the request from an authenticated staff member? ──
    function isStaff() {
      return request.auth != null;
    }

    // ── products ────────────────────────────────────────────────────
    // Customers (unauthenticated) can READ the menu.
    // Only authenticated staff can CREATE / UPDATE / DELETE products.
    match /products/{productId} {
      allow read:   if true;
      allow write:  if isStaff();
    }

    // ── orders ──────────────────────────────────────────────────────
    // Anyone (customers) can CREATE an order (checkout).
    // Only staff can READ orders (dashboard) and UPDATE them
    // (status changes, payment, archiving, soft-delete).
    // Hard DELETE is never allowed — the app uses soft deletion.
    match /orders/{orderId} {
      allow create: if true;
      allow read:   if isStaff();
      allow update: if isStaff()
                    && request.resource.data.isDeleted == resource.data.isDeleted
                       || request.resource.data.isDeleted == true;
      allow delete: if false;
    }

    // ── logs ────────────────────────────────────────────────────────
    // Activity logs are staff-only (read + write).
    match /logs/{logId} {
      allow read, write: if isStaff();
    }

    // ── deny everything else ────────────────────────────────────────
    match /{document=**} {
      allow read, write: if false;
    }
  }
}`;

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* silent */ }
  };
  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 text-white text-xs rounded-lg transition-colors font-medium"
    >
      {copied
        ? <><Check className="size-3 text-green-400" /> Copied!</>
        : <><Copy className="size-3" /> Copy</>}
    </button>
  );
}

function FirebaseConfigPanel() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="size-10 rounded-xl bg-orange-100 flex items-center justify-center">
          <Shield className="size-5 text-orange-600" />
        </div>
        <div>
          <h2 className="font-bold text-stone-900" style={{ fontSize: '1.1rem' }}>Firebase Configuration</h2>
          <p className="text-sm text-stone-500">Security rules, project info &amp; onSnapshot architecture</p>
        </div>
      </div>

      {/* Info cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            icon: <Zap className="size-4 text-orange-500" />,
            title: 'Live Updates',
            desc: 'onSnapshot listeners on products & orders — zero polling, instant UI sync across all tabs.',
            bg: 'bg-orange-50 border-orange-100',
          },
          {
            icon: <Database className="size-4 text-blue-500" />,
            title: 'Offline Queue',
            desc: 'Writes queue to localStorage when offline. processSyncQueue() replays them on reconnect.',
            bg: 'bg-blue-50 border-blue-100',
          },
          {
            icon: <Lock className="size-4 text-emerald-500" />,
            title: 'Soft Deletion',
            desc: 'Orders are never hard-deleted. isDeleted flag hides them; archived orders expire after 30 days.',
            bg: 'bg-emerald-50 border-emerald-100',
          },
        ].map(({ icon, title, desc, bg }) => (
          <div key={title} className={`rounded-2xl border p-4 ${bg}`}>
            <div className="flex items-center gap-2 mb-2">
              {icon}
              <span className="font-semibold text-stone-800 text-sm">{title}</span>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">{desc}</p>
          </div>
        ))}
      </div>

      {/* Project details */}
      <Card className="bg-white border-stone-100 rounded-2xl shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="size-4 text-orange-600" /> Project Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {[
              { label: 'Project ID', value: 'alpha-food-e5426' },
              { label: 'Auth Domain', value: 'alpha-food-e5426.firebaseapp.com' },
              { label: 'Orders Collection', value: 'orders  (onSnapshot, ordered by createdAt desc)' },
              { label: 'Products Collection', value: 'products  (onSnapshot, unordered)' },
              { label: 'Logs Collection', value: 'logs  (staff-only read/write)' },
              { label: 'Soft-delete field', value: 'isDeleted: true  |  Archive expiry: 30 days' },
            ].map(({ label, value }) => (
              <div key={label} className="bg-stone-50 rounded-xl p-3 border border-stone-100">
                <p className="text-xs text-stone-400 mb-0.5">{label}</p>
                <p className="font-mono text-xs text-stone-800 break-all">{value}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Security Rules */}
      <Card className="bg-zinc-950 border-zinc-800 rounded-2xl shadow-xl overflow-hidden">
        <CardHeader className="pb-3 border-b border-zinc-800 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="size-4 text-orange-400" />
            <CardTitle className="text-white text-base">Firestore Security Rules</CardTitle>
            <Badge className="bg-orange-600/20 text-orange-400 border-orange-600/30 text-xs ml-1">
              firestore.rules
            </Badge>
          </div>
          <CopyButton text={FIREBASE_RULES} />
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[480px]">
            <pre className="p-5 text-xs text-zinc-300 leading-relaxed font-mono whitespace-pre overflow-x-auto">
              <code>
                {FIREBASE_RULES.split('\n').map((line, i) => {
                  // Syntax highlighting via spans
                  const isComment = line.trim().startsWith('//') || line.trim().startsWith('*');
                  const isKeyword = /\b(allow|match|function|if|return|service|rules_version)\b/.test(line);
                  const isRule = /\b(read|write|create|update|delete|get|list)\b/.test(line);
                  return (
                    <span key={i} className="block hover:bg-white/5 px-1 -mx-1 rounded transition-colors">
                      <span className="select-none text-zinc-600 mr-4 text-right inline-block w-6">{i + 1}</span>
                      {isComment
                        ? <span className="text-zinc-500">{line}</span>
                        : line.includes("'2'") || line.includes('false') || line.includes('true')
                        ? <span className="text-amber-300">{line}</span>
                        : isRule
                        ? <span className="text-emerald-400">{line}</span>
                        : isKeyword
                        ? <span className="text-blue-400">{line}</span>
                        : <span>{line}</span>
                      }
                    </span>
                  );
                })}
              </code>
            </pre>
          </ScrollArea>
        </CardContent>
        <div className="border-t border-zinc-800 px-5 py-3 flex items-start gap-2 bg-zinc-900/50">
          <Shield className="size-3.5 text-orange-400 mt-0.5 shrink-0" />
          <p className="text-xs text-zinc-400 leading-relaxed">
            Copy these rules → Firebase Console → Firestore Database → Rules → paste → Publish.
            The rules allow <span className="text-orange-400">unauthenticated customers</span> to create orders &amp; read products,
            while <span className="text-orange-400">authenticated staff</span> have full dashboard access.
            Hard deletion is <span className="text-red-400">blocked</span> at the rules level to protect revenue analytics.
          </p>
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OrderCard
// ─────────────────────────────────────────────────────────────────────────────
function OrderCard({
  order, onUpdateStatus, onInitiatePayment, processingOrderId, onCancelClick,
}: {
  order: Order;
  onUpdateStatus: (id: string, status: OrderStatus) => Promise<void> | void;
  onInitiatePayment?: (order: Order) => void;
  processingOrderId?: string | null;
  onCancelClick?: (orderId: string) => void;
}) {
  const isProcessing = processingOrderId === order.id;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
      <Card className="overflow-hidden border-stone-100 rounded-xl hover:shadow-md transition-shadow bg-white">
        <div className="px-3 py-2.5 border-b border-stone-100 flex justify-between items-center bg-gradient-to-r from-stone-50 to-white">
          <span className="font-mono font-bold text-stone-400 text-xs">#{order.id.slice(0, 6)}</span>
          <span className="text-xs text-stone-400">{new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        <div className="p-3">
          <div className="flex justify-between items-start mb-2">
            <h4 className="font-bold text-stone-900">{order.customerName || 'Guest'}</h4>
            <span className="bg-orange-50 text-orange-700 rounded-lg px-2 py-0.5 text-xs font-bold border border-orange-100">₹{order.totalAmount.toFixed(0)}</span>
          </div>
          <ul className="text-sm text-stone-500 space-y-0.5 mb-3">
            {order.items.map((item, i) => <li key={i}>{item.quantity}× {item.name}</li>)}
          </ul>
          <div className="flex gap-2 pt-2 border-t border-stone-100">
            {(['pending','preparing','ready'] as OrderStatus[]).includes(order.status) && (
              <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-600 hover:bg-red-50 px-2 border border-transparent hover:border-red-100" onClick={() => onCancelClick ? onCancelClick(order.id) : onUpdateStatus(order.id, 'cancelled')} disabled={isProcessing}>
                <X className="size-4" />
              </Button>
            )}
            {order.status === 'pending' && (
              <Button size="sm" className="flex-1 bg-blue-600 hover:bg-blue-700 text-white" onClick={() => onUpdateStatus(order.id, 'preparing')} disabled={isProcessing}>
                {isProcessing ? <Loader2 className="size-4 animate-spin" /> : 'Start Preparing'}
              </Button>
            )}
            {order.status === 'preparing' && (
              <Button size="sm" className="flex-1 bg-green-600 hover:bg-green-700 text-white" onClick={() => onUpdateStatus(order.id, 'ready')} disabled={isProcessing}>
                {isProcessing ? <Loader2 className="size-4 animate-spin" /> : 'Mark Ready'}
              </Button>
            )}
            {order.status === 'ready' && (
              <Button size="sm" variant="outline" className="flex-1 border-stone-300 hover:bg-stone-100 text-stone-700" onClick={() => onInitiatePayment ? onInitiatePayment(order) : onUpdateStatus(order.id, 'completed')} disabled={isProcessing}>
                {isProcessing ? <Loader2 className="size-4 animate-spin" /> : 'Complete'}
              </Button>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ShoppingBagIcon
// ─────────────────────────────────────────────────────────────────────────────
function ShoppingBagIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}
