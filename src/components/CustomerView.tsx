import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Product, CartItem, ProductVariant, Order } from '../types';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import {
  Plus, ShoppingCart, ArrowUpDown, Coffee, Filter,
  Flame, Leaf, Cookie, Sandwich, GlassWater, LayoutGrid, ClipboardList,
} from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { MyOrdersSheet } from './MyOrdersSheet';

interface CustomerViewProps {
  products: Product[];
  addToCart: (product: Product, variant?: ProductVariant) => void;
  cart: CartItem[];
  openCart: () => void;
  trackedOrderIds: string[];
  orders: Order[];
  onOpenTracker: (orderId: string) => void;
  onRemoveTracked: (orderId: string) => void;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  All: <LayoutGrid className="size-4" />,
  Coffee: <Coffee className="size-4" />,
  Tea: <Leaf className="size-4" />,
  Bakery: <Cookie className="size-4" />,
  Snacks: <Sandwich className="size-4" />,
  'Cold Drinks': <GlassWater className="size-4" />,
};

const cardVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, delay: i * 0.055, ease: [0.22, 1, 0.36, 1] },
  }),
};

const heroVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

export function CustomerView({ products, addToCart, cart, openCart, trackedOrderIds, orders, onOpenTracker, onRemoveTracked }: CustomerViewProps) {
  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortOption, setSortOption] = useState('recommended');
  const [isMyOrdersOpen, setIsMyOrdersOpen] = useState(false);

  // Count truly active (non-terminal) tracked orders
  const activeTrackedCount = trackedOrderIds.filter((id) => {
    const order = orders.find((o) => o.id === id);
    return order && ['pending', 'preparing', 'ready'].includes(order.status);
  }).length;

  const categories = ['All', ...Array.from(new Set(products.map(p => p.category))).filter(Boolean).sort()];

  const filteredProducts = products
    .filter(p => p.available)
    .filter(p => activeCategory === 'All' || p.category === activeCategory)
    .sort((a, b) => {
      if (sortOption === 'price-asc') return a.price - b.price;
      if (sortOption === 'price-desc') return b.price - a.price;
      if (sortOption === 'name-asc') return a.name.localeCompare(b.name);
      return 0;
    });

  const handleVariantSelect = (productId: string, variantId: string) => {
    setSelectedVariants(prev => ({ ...prev, [productId]: variantId }));
  };

  const handleAddToCartClick = (product: Product) => {
    if (product.variants && product.variants.length > 0) {
      let variantId = selectedVariants[product.id];
      if (!variantId && product.variants.length === 1) variantId = product.variants[0].id;
      const variant = product.variants.find(v => v.id === variantId);
      if (variant) addToCart(product, variant);
    } else {
      addToCart(product);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50">
      {/* ── Sticky Header ─────────────────────────────────────── */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-stone-200/70 shadow-sm">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <motion.div
              whileHover={{ rotate: 10, scale: 1.1 }}
              transition={{ type: 'spring', stiffness: 300 }}
              className="size-9 bg-gradient-to-br from-orange-500 to-orange-700 rounded-xl flex items-center justify-center shadow-md shadow-orange-200"
            >
              <Coffee className="size-5 text-white" />
            </motion.div>
            <div className="leading-none">
              <p className="font-bold text-stone-900 tracking-tight">Alpha Order</p>
              <p className="text-[11px] text-stone-400 hidden sm:block">Fresh brewed for you</p>
            </div>
          </div>

          {/* Cart button */}
          <div className="flex items-center gap-2">
            {/* My Orders button — visible whenever there are tracked IDs */}
            {trackedOrderIds.length > 0 && (
              <motion.button
                whileTap={{ scale: 0.93 }}
                onClick={() => setIsMyOrdersOpen(true)}
                className="relative flex items-center gap-2 bg-white border border-stone-200 hover:border-orange-300 hover:bg-orange-50 text-stone-700 px-3 py-2 rounded-xl shadow-sm transition-colors"
              >
                <ClipboardList className="size-4 text-orange-600" />
                <span className="hidden sm:inline text-sm font-medium">My Orders</span>
                {activeTrackedCount > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-2 -right-2 min-w-[1.25rem] h-5 px-1 bg-orange-600 text-white rounded-full flex items-center justify-center font-bold shadow"
                    style={{ fontSize: 10 }}
                  >
                    {activeTrackedCount}
                  </motion.span>
                )}
                {/* Pulse ring when there are active orders */}
                {activeTrackedCount > 0 && (
                  <motion.span
                    animate={{ scale: [1, 1.5], opacity: [0.5, 0] }}
                    transition={{ repeat: Infinity, duration: 1.8, ease: 'easeOut' }}
                    className="absolute -top-2 -right-2 min-w-[1.25rem] h-5 rounded-full bg-orange-400"
                  />
                )}
              </motion.button>
            )}

            <motion.button
              whileTap={{ scale: 0.93 }}
              onClick={openCart}
              className="relative flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-xl shadow-md shadow-orange-100 transition-colors"
            >
              <ShoppingCart className="size-4" />
              <span className="hidden sm:inline">Cart</span>
              <AnimatePresence>
                {cartCount > 0 && (
                  <motion.span
                    key="badge"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    className="absolute -top-2 -right-2 size-5 bg-white text-orange-600 rounded-full flex items-center justify-center font-bold shadow"
                    style={{ fontSize: 11 }}
                  >
                    {cartCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </header>

      {/* ── Main layout: sidebar on desktop, stacked on mobile ── */}
      <div className="max-w-[1400px] mx-auto flex">

        {/* ── Desktop Sidebar ─────────────────────────────── */}
        <aside className="hidden lg:flex flex-col w-64 xl:w-72 shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto border-r border-stone-200/60 bg-white/60 backdrop-blur-sm p-6 gap-6">
          {/* Hero blurb */}
          <motion.div
            initial="hidden"
            animate="visible"
            variants={heroVariants}
            className="rounded-2xl overflow-hidden relative aspect-[4/3]"
          >
            <ImageWithFallback
              src="https://images.unsplash.com/photo-1718552160371-82f3b1cf6e09?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=600&q=80"
              alt="Alpha Order cafe"
              className="size-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-stone-900/70 to-transparent flex flex-col justify-end p-4">
              <p className="text-white font-bold leading-tight">Freshly Brewed for You</p>
              <p className="text-stone-300 text-xs mt-0.5">Order. Pick up. Enjoy.</p>
            </div>
          </motion.div>

          {/* Categories */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-stone-400 mb-3">Menu</p>
            <nav className="flex flex-col gap-1">
              {categories.map(cat => (
                <motion.button
                  key={cat}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setActiveCategory(cat)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left ${
                    activeCategory === cat
                      ? 'bg-orange-600 text-white shadow-md shadow-orange-100'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                  }`}
                >
                  <span className={activeCategory === cat ? 'text-white/90' : 'text-stone-400'}>
                    {CATEGORY_ICONS[cat] ?? <Coffee className="size-4" />}
                  </span>
                  {cat}
                  {activeCategory === cat && (
                    <span className="ml-auto text-[11px] bg-white/20 rounded-md px-1.5 py-0.5">
                      {filteredProducts.length}
                    </span>
                  )}
                </motion.button>
              ))}
            </nav>
          </div>

          {/* Sort */}
          <div className="mt-auto">
            <p className="text-[11px] font-bold uppercase tracking-widest text-stone-400 mb-2">Sort</p>
            <Select value={sortOption} onValueChange={setSortOption}>
              <SelectTrigger className="w-full bg-stone-50 border-stone-200 h-9">
                <div className="flex items-center gap-2 text-stone-600">
                  <ArrowUpDown className="size-3.5 shrink-0" />
                  <SelectValue placeholder="Sort By" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recommended">Recommended</SelectItem>
                <SelectItem value="price-asc">Price: Low to High</SelectItem>
                <SelectItem value="price-desc">Price: High to Low</SelectItem>
                <SelectItem value="name-asc">Name: A–Z</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </aside>

        {/* ── Main Content ──────────────────────────────────── */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 pb-24 pt-0">

          {/* Mobile Hero */}
          <div className="lg:hidden relative h-48 sm:h-60 mx-[-1rem] sm:mx-[-1.5rem] overflow-hidden">
            <ImageWithFallback
              src="https://images.unsplash.com/photo-1718552160371-82f3b1cf6e09?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=800&q=80"
              alt="Alpha Order"
              className="size-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-stone-900/80 via-stone-900/30 to-transparent flex flex-col justify-end px-5 pb-6">
              <motion.div initial="hidden" animate="visible" variants={heroVariants}>
                <div className="flex items-center gap-2 mb-1">
                  <Flame className="size-4 text-orange-400" />
                  <span className="text-orange-300 font-medium" style={{ fontSize: 12 }}>Today's Special</span>
                </div>
                <p className="text-white font-bold text-2xl leading-tight">Freshly Brewed</p>
                <p className="text-stone-300 text-sm">Order. Pick up. Enjoy.</p>
              </motion.div>
            </div>
          </div>

          {/* Mobile: Sticky Category Chips + Sort */}
          <div className="lg:hidden sticky top-16 z-20 bg-stone-50/95 backdrop-blur-md pt-3 pb-3 mb-4 border-b border-stone-200/60">
            <div className="flex items-center justify-between gap-3">
              <div className="flex gap-2 overflow-x-auto no-scrollbar items-center">
                {categories.map(cat => (
                  <motion.button
                    key={cat}
                    whileTap={{ scale: 0.93 }}
                    onClick={() => setActiveCategory(cat)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full whitespace-nowrap transition-all border text-sm font-medium shrink-0 ${
                      activeCategory === cat
                        ? 'bg-orange-600 text-white border-transparent shadow-md shadow-orange-100'
                        : 'bg-white text-stone-600 border-stone-200 hover:border-orange-200'
                    }`}
                  >
                    {CATEGORY_ICONS[cat] ?? <Coffee className="size-3.5" />}
                    {cat}
                  </motion.button>
                ))}
              </div>
              <Select value={sortOption} onValueChange={setSortOption}>
                <SelectTrigger className="h-9 w-[42px] sm:w-[130px] bg-white border-stone-200 shrink-0 px-2.5">
                  <ArrowUpDown className="size-3.5 text-stone-500 shrink-0" />
                  <SelectValue className="hidden sm:block" />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="recommended">Recommended</SelectItem>
                  <SelectItem value="price-asc">Price: Low to High</SelectItem>
                  <SelectItem value="price-desc">Price: High to Low</SelectItem>
                  <SelectItem value="name-asc">Name: A–Z</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Desktop sort bar */}
          <div className="hidden lg:flex items-center justify-between py-5">
            <div>
              <h2 className="font-bold text-stone-900">{activeCategory === 'All' ? 'All Items' : activeCategory}</h2>
              <p className="text-stone-400 text-sm">{filteredProducts.length} item{filteredProducts.length !== 1 ? 's' : ''}</p>
            </div>
            <Select value={sortOption} onValueChange={setSortOption}>
              <SelectTrigger className="w-[170px] bg-white border-stone-200 h-9">
                <div className="flex items-center gap-2 text-stone-600">
                  <ArrowUpDown className="size-3.5" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="recommended">Recommended</SelectItem>
                <SelectItem value="price-asc">Price: Low to High</SelectItem>
                <SelectItem value="price-desc">Price: High to Low</SelectItem>
                <SelectItem value="name-asc">Name: A–Z</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Product Grid */}
          {products.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center py-24 text-stone-400"
            >
              <div className="size-16 rounded-2xl bg-stone-100 flex items-center justify-center mb-4">
                <Coffee className="size-8 text-stone-300" />
              </div>
              <p className="font-medium text-stone-600">Menu Coming Soon</p>
              <p className="text-sm text-stone-400 mt-1">We're updating our offerings. Check back soon!</p>
            </motion.div>
          ) : filteredProducts.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center justify-center py-24 text-stone-400 bg-white rounded-2xl border border-dashed border-stone-200"
            >
              <Filter className="size-10 text-stone-300 mb-3" />
              <p className="font-medium text-stone-600">No items found</p>
              <button
                onClick={() => { setActiveCategory('All'); setSortOption('recommended'); }}
                className="mt-2 text-orange-600 text-sm font-medium hover:underline"
              >
                Clear filters
              </button>
            </motion.div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeCategory + sortOption}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4 lg:gap-5"
              >
                {filteredProducts.map((product, i) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    index={i}
                    selectedVariantId={selectedVariants[product.id]}
                    onVariantSelect={handleVariantSelect}
                    onAddToCart={handleAddToCartClick}
                  />
                ))}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* My Orders sheet */}
      <MyOrdersSheet
        isOpen={isMyOrdersOpen}
        onClose={() => setIsMyOrdersOpen(false)}
        trackedIds={trackedOrderIds}
        orders={orders}
        onTrackOrder={onOpenTracker}
        onRemoveTracked={onRemoveTracked}
      />
    </div>
  );
}

/* ── Product Card ─────────────────────────────────────────── */
interface ProductCardProps {
  product: Product;
  index: number;
  selectedVariantId?: string;
  onVariantSelect: (productId: string, variantId: string) => void;
  onAddToCart: (product: Product) => void;
}

function ProductCard({ product, index, selectedVariantId, onVariantSelect, onAddToCart }: ProductCardProps) {
  const effectiveVariantId =
    selectedVariantId ||
    (product.variants && product.variants.length === 1 ? product.variants[0].id : undefined);

  const canAdd =
    !product.variants ||
    product.variants.length === 0 ||
    !!effectiveVariantId;

  const displayPrice = (() => {
    if (product.variants && product.variants.length > 0) {
      const min = Math.min(...product.variants.map(v => v.price));
      return `From ₹${min}`;
    }
    return `₹${product.price}`;
  })();

  return (
    <motion.div
      custom={index}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      whileHover={{ y: -4, transition: { duration: 0.2, ease: 'easeOut' } }}
      className="bg-white rounded-2xl overflow-hidden border border-stone-100 shadow-sm hover:shadow-xl hover:shadow-stone-100 transition-shadow flex flex-col"
    >
      {/* Image */}
      <div className="relative h-44 bg-stone-100 overflow-hidden">
        <ImageWithFallback
          src={product.imageUrl}
          alt={product.name}
          className="size-full object-cover transition-transform duration-500 hover:scale-105"
        />
        {/* Price badge */}
        <div className="absolute top-3 right-3">
          <span className="bg-white/95 backdrop-blur-sm text-stone-900 rounded-xl px-2.5 py-1 text-xs font-bold shadow-sm">
            {displayPrice}
          </span>
        </div>
        {/* Category badge */}
        <div className="absolute top-3 left-3">
          <span className="bg-black/40 backdrop-blur-sm text-white rounded-lg px-2 py-0.5 uppercase tracking-wider" style={{ fontSize: 10 }}>
            {product.category}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-col flex-1 p-4 gap-3">
        <div>
          <h3 className="font-bold text-stone-900 leading-snug">{product.name}</h3>
          <p className="text-stone-500 text-sm mt-1 line-clamp-2">{product.description}</p>
        </div>

        {/* Variant selector */}
        {product.variants && product.variants.length > 1 ? (
          <Select
            value={effectiveVariantId}
            onValueChange={(v) => onVariantSelect(product.id, v)}
          >
            <SelectTrigger className="h-9 text-sm bg-stone-50 border-stone-200">
              <SelectValue placeholder="Choose option" />
            </SelectTrigger>
            <SelectContent>
              {product.variants.map(v => (
                <SelectItem key={v.id} value={v.id}>
                  <span className="flex items-center gap-2">
                    <span>{v.name}</span>
                    <span className="text-stone-400">·</span>
                    <span className="text-stone-600">₹{v.price}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : product.variants && product.variants.length === 1 ? (
          <div className="flex items-center gap-2 bg-stone-50 rounded-lg px-3 py-2 border border-stone-100">
            <span className="text-sm text-stone-600">{product.variants[0].name}</span>
            <span className="ml-auto text-sm font-bold text-stone-800">₹{product.variants[0].price}</span>
          </div>
        ) : null}

        {/* Add button */}
        <motion.button
          whileTap={{ scale: 0.94 }}
          onClick={() => onAddToCart(product)}
          disabled={!canAdd}
          className={`mt-auto flex items-center justify-center gap-2 w-full py-2.5 rounded-xl font-medium transition-all ${
            canAdd
              ? 'bg-orange-600 hover:bg-orange-700 text-white shadow-md shadow-orange-100 active:shadow-sm'
              : 'bg-stone-100 text-stone-400 cursor-not-allowed'
          }`}
        >
          <Plus className="size-4" />
          Add to Order
        </motion.button>
      </div>
    </motion.div>
  );
}