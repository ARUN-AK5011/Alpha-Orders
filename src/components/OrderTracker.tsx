import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Order } from '../types';
import {
  ArrowLeft, CheckCircle2, ChefHat, Bell, Banknote, Receipt,
  Coffee, Sparkles, Clock, Wifi, XCircle, Flame,
} from 'lucide-react';

// ─── Step Definitions ─────────────────────────────────────────────────────────
const STEPS = [
  {
    label: 'Order Received',
    hint: 'Your order is confirmed and in the queue',
    icon: Receipt,
    activeText: 'text-orange-600',
    doneText: 'text-green-700',
  },
  {
    label: 'Being Prepared',
    hint: 'Our team is working on your order',
    icon: ChefHat,
    activeText: 'text-orange-600',
    doneText: 'text-green-700',
  },
  {
    label: 'Ready for Pickup',
    hint: 'Your order is at the counter!',
    icon: Bell,
    activeText: 'text-orange-600',
    doneText: 'text-green-700',
  },
  {
    label: 'Payment Complete',
    hint: 'Enjoy your order — thank you!',
    icon: Banknote,
    activeText: 'text-green-600',
    doneText: 'text-green-700',
  },
] as const;

const STATUS_TO_STEP: Record<string, number> = {
  pending: 1,
  preparing: 2,
  ready: 3,
  completed: 4,
  archived: 4,
};

const STATUS_INFO: Record<string, { emoji: string; title: string; subtitle: string; gradient: string }> = {
  pending: {
    emoji: '✅',
    title: 'Order Placed!',
    subtitle: 'Hang tight — your order is in the queue',
    gradient: 'from-orange-500 to-orange-700',
  },
  preparing: {
    emoji: '🔥',
    title: 'Being Prepared',
    subtitle: 'Our team is brewing your order right now',
    gradient: 'from-orange-500 to-amber-600',
  },
  ready: {
    emoji: '🎉',
    title: 'Ready for Pickup!',
    subtitle: 'Please collect your order at the counter',
    gradient: 'from-emerald-500 to-green-600',
  },
  completed: {
    emoji: '🏆',
    title: 'Enjoy Your Order!',
    subtitle: 'Payment confirmed. See you again soon!',
    gradient: 'from-green-500 to-emerald-600',
  },
  archived: {
    emoji: '✨',
    title: 'Order Complete',
    subtitle: 'Thank you for ordering with Alpha Order!',
    gradient: 'from-green-500 to-emerald-600',
  },
  cancelled: {
    emoji: '❌',
    title: 'Order Cancelled',
    subtitle: 'Your order has been cancelled. Please speak to staff.',
    gradient: 'from-red-500 to-rose-600',
  },
};

// ─── Confetti particle ────────────────────────────────────────────────────────
const CONFETTI_EMOJIS = ['🎉', '✨', '☕', '🧁', '🎊', '⭐', '🥐'];
function ConfettiParticle({ index }: { index: number }) {
  const emoji = CONFETTI_EMOJIS[index % CONFETTI_EMOJIS.length];
  return (
    <motion.div
      initial={{ y: 60, opacity: 1, scale: 0.5, rotate: 0 }}
      animate={{ y: -200, opacity: 0, scale: 1.2, rotate: (index % 2 === 0 ? 1 : -1) * 30 }}
      transition={{ duration: 1.4, delay: index * 0.12, ease: [0.22, 1, 0.36, 1] }}
      className="absolute text-2xl pointer-events-none select-none"
      style={{ left: `${10 + (index * 13) % 80}%`, bottom: '20%' }}
    >
      {emoji}
    </motion.div>
  );
}

// ─── Relative time ────────────────────────────────────────────────────────────
function useRelativeTime(timestamp?: number) {
  const [label, setLabel] = useState('just now');
  useEffect(() => {
    if (!timestamp) return;
    const update = () => {
      const diff = Math.floor((Date.now() - timestamp) / 1000);
      if (diff < 10) setLabel('just now');
      else if (diff < 60) setLabel(`${diff}s ago`);
      else if (diff < 3600) setLabel(`${Math.floor(diff / 60)}m ago`);
      else setLabel(`${Math.floor(diff / 3600)}h ago`);
    };
    update();
    const id = setInterval(update, 10000);
    return () => clearInterval(id);
  }, [timestamp]);
  return label;
}

// ─── Main Component ───────────────────────────────────────────────────────────
interface OrderTrackerProps {
  orderId: string;
  orders: Order[];
  onClose: () => void;
}

export function OrderTracker({ orderId, orders, onClose }: OrderTrackerProps) {
  const order = orders.find((o) => o.id === orderId);

  const prevStatusRef = useRef<string | undefined>(undefined);
  const [flash, setFlash] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    const current = order?.status;
    if (prevStatusRef.current !== undefined && current !== prevStatusRef.current) {
      setFlash(true);
      setTimeout(() => setFlash(false), 800);
      if (current === 'completed' || current === 'archived') {
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 2000);
      }
    }
    prevStatusRef.current = current;
  }, [order?.status]);

  const updatedAt = useRelativeTime(order?.updatedAt);
  const currentStep = order ? (STATUS_TO_STEP[order.status] ?? 1) : 1;
  const isCancelled = order?.status === 'cancelled';
  const isCompleted = order?.status === 'completed' || order?.status === 'archived';
  const statusInfo = STATUS_INFO[order?.status ?? 'pending'];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      // ✅ No overflow-hidden here — let the inner scroll work freely
      className="fixed inset-0 z-[80] bg-stone-50"
    >
      {/* Ambient blobs — purely decorative, don't affect layout */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 -right-32 w-72 h-72 rounded-full bg-orange-100/50 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-orange-50/70 blur-3xl" />
      </div>

      {/* Flash ring on status change */}
      <AnimatePresence>
        {flash && (
          <motion.div
            initial={{ opacity: 0.5 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7 }}
            className="absolute inset-0 pointer-events-none border-4 border-orange-400 z-10"
          />
        )}
      </AnimatePresence>

      {/* Confetti */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
        <AnimatePresence>
          {showConfetti && Array.from({ length: 7 }, (_, i) => (
            <ConfettiParticle key={i} index={i} />
          ))}
        </AnimatePresence>
      </div>

      {/*
        ✅ Root column — fills full screen height as a flex column.
           max-w-lg centres on desktop; full width on mobile.
      */}
      <div className="relative h-full w-full flex flex-col max-w-lg mx-auto">

        {/* ── Fixed top bar (never scrolls away) ───────────────────────────── */}
        <div className="shrink-0 px-4 pt-5 pb-3 flex items-center justify-between bg-stone-50/90 backdrop-blur-sm">
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={onClose}
            className="flex items-center gap-1.5 text-stone-500 hover:text-stone-800 transition-colors"
          >
            <ArrowLeft className="size-4" />
            <span className="text-sm font-medium">Back to Menu</span>
          </motion.button>

          <div className="flex items-center gap-1.5 bg-white border border-stone-100 rounded-full px-3 py-1.5 shadow-sm">
            <motion.div
              animate={{ scale: [1, 1.35, 1], opacity: [1, 0.4, 1] }}
              transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
              className="size-1.5 rounded-full bg-green-400"
            />
            <span className="text-xs text-stone-500 font-medium">Live</span>
            <Wifi className="size-3 text-stone-400" />
          </div>
        </div>

        {/*
          ✅ Scrollable body:
            - flex-1     → takes all remaining vertical space
            - min-h-0    → REQUIRED: prevents flex child from overflowing (auto min-height bug)
            - overflow-y-auto → enables scroll
            - scrollbar hidden via inline style (works on all browsers)
        */}
        <div
          className="flex-1 min-h-0 overflow-y-auto px-4 pb-10 space-y-3"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' } as React.CSSProperties}
        >
          <style>{`.tracker-scroll::-webkit-scrollbar{display:none}`}</style>

          {/* ── Status Banner ──────────────────────────────────────────────── */}
          <AnimatePresence mode="wait">
            <motion.div
              key={order?.status ?? 'loading'}
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className={`rounded-2xl sm:rounded-3xl p-4 sm:p-6 text-center bg-gradient-to-br ${statusInfo?.gradient ?? 'from-orange-500 to-orange-700'} shadow-lg shadow-orange-200/40`}
            >
              <motion.div
                initial={{ scale: 0, rotate: -15 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 280, delay: 0.08 }}
                className="text-4xl sm:text-5xl mb-2 sm:mb-3 block"
              >
                {statusInfo?.emoji ?? '⏳'}
              </motion.div>

              <h1 className="text-white font-bold mb-1 text-lg sm:text-xl">
                {statusInfo?.title ?? 'Loading…'}
              </h1>
              <p className="text-white/80 text-xs sm:text-sm leading-relaxed">
                {statusInfo?.subtitle}
              </p>

              {order && (
                <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 bg-white/20 backdrop-blur-sm rounded-xl px-3 py-2">
                  <span className="font-mono text-xs sm:text-sm font-bold text-white">
                    #{order.id.slice(0, 8).toUpperCase()}
                  </span>
                  <span className="text-white/40 text-xs">·</span>
                  <span className="text-white/90 text-xs sm:text-sm">{order.customerName}</span>
                  <span className="text-white/40 text-xs">·</span>
                  <span className="font-bold text-white text-xs sm:text-sm">₹{order.totalAmount.toFixed(0)}</span>
                </div>
              )}

              {order?.status === 'ready' && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 }}
                  className="mt-2.5 bg-white/25 rounded-xl px-3 py-2 flex items-center justify-center gap-2"
                >
                  <Bell className="size-3.5 text-white" />
                  <span className="text-white font-semibold text-xs sm:text-sm">Please collect at the counter</span>
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* ── Timeline ───────────────────────────────────────────────────── */}
          {!isCancelled && (
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-stone-100 shadow-sm p-4 sm:p-5">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="size-4 text-orange-500 shrink-0" />
                <h3 className="font-bold text-stone-900 text-sm">Order Progress</h3>
                <span className="ml-auto text-xs text-stone-400">
                  Updated {updatedAt}
                </span>
              </div>

              <div>
                {STEPS.map((step, idx) => {
                  const stepNum = idx + 1;
                  const state: 'done' | 'active' | 'upcoming' =
                    stepNum < currentStep ? 'done' :
                    stepNum === currentStep ? 'active' : 'upcoming';
                  const Icon = step.icon;
                  const isLast = idx === STEPS.length - 1;

                  return (
                    <div key={step.label} className="flex gap-3">
                      {/* Icon + connector column */}
                      <div className="flex flex-col items-center shrink-0">
                        <motion.div
                          initial={false}
                          animate={
                            state === 'done'
                              ? { backgroundColor: '#16a34a', borderColor: '#16a34a' }
                              : state === 'active'
                              ? { backgroundColor: '#ea580c', borderColor: '#ea580c' }
                              : { backgroundColor: '#fafaf9', borderColor: '#e7e5e4' }
                          }
                          transition={{ duration: 0.5 }}
                          className="size-9 sm:size-10 rounded-xl border-2 flex items-center justify-center z-10 shrink-0"
                        >
                          <AnimatePresence mode="wait">
                            {state === 'done' ? (
                              <motion.div
                                key="done"
                                initial={{ scale: 0, rotate: -20 }}
                                animate={{ scale: 1, rotate: 0 }}
                                transition={{ type: 'spring', stiffness: 400 }}
                              >
                                <CheckCircle2 className="size-4 sm:size-5 text-white" />
                              </motion.div>
                            ) : state === 'active' ? (
                              <motion.div
                                key="active"
                                animate={{ scale: [1, 1.18, 1] }}
                                transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
                              >
                                <Icon className="size-4 sm:size-5 text-white" />
                              </motion.div>
                            ) : (
                              <motion.div key="upcoming" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                <Icon className="size-4 sm:size-5 text-stone-300" />
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>

                        {/* Connector line */}
                        {!isLast && (
                          <motion.div
                            initial={false}
                            animate={{ backgroundColor: state === 'done' ? '#16a34a' : '#e7e5e4' }}
                            transition={{ duration: 0.6 }}
                            className="w-0.5 flex-1 min-h-[2rem] my-0.5 rounded-full"
                          />
                        )}
                      </div>

                      {/* Text */}
                      <div className={`flex-1 pt-1.5 ${!isLast ? 'pb-5 sm:pb-6' : 'pb-0'}`}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className={`text-sm font-semibold ${
                            state === 'active' ? step.activeText
                            : state === 'done' ? step.doneText
                            : 'text-stone-400'
                          }`}>
                            {step.label}
                          </p>
                          {state === 'active' && (
                            <div className="flex gap-0.5">
                              {[0, 1, 2].map((d) => (
                                <motion.span
                                  key={d}
                                  animate={{ y: [0, -3, 0] }}
                                  transition={{ repeat: Infinity, duration: 0.9, delay: d * 0.15 }}
                                  className="size-1 rounded-full bg-orange-400 inline-block"
                                />
                              ))}
                            </div>
                          )}
                        </div>
                        <p className={`text-xs mt-0.5 ${
                          state === 'active' ? 'text-stone-500'
                          : state === 'done' ? 'text-green-500'
                          : 'text-stone-300'
                        }`}>
                          {state === 'done' ? 'Completed ✓' : state === 'active' ? step.hint : 'Waiting…'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Cancelled card ─────────────────────────────────────────────── */}
          {isCancelled && (
            <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex items-start gap-3">
              <div className="size-9 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
                <XCircle className="size-4 text-red-500" />
              </div>
              <div>
                <p className="font-semibold text-red-700 text-sm">Order Cancelled</p>
                <p className="text-xs text-red-500 mt-0.5 leading-relaxed">
                  This order has been cancelled. If you believe this is a mistake, please speak to a staff member.
                </p>
              </div>
            </div>
          )}

          {/* ── Order Summary ──────────────────────────────────────────────── */}
          {order && (
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-stone-100 shadow-sm p-4 sm:p-5">
              <div className="flex items-center gap-2 mb-3">
                <Coffee className="size-4 text-orange-500 shrink-0" />
                <h3 className="font-bold text-stone-900 text-sm">Order Summary</h3>
                {order.paymentMethod !== 'pending' && (
                  <span className={`ml-auto flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                    order.paymentMethod === 'cash'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-blue-100 text-blue-700'
                  }`}>
                    {order.paymentMethod === 'cash' ? '💵 Cash' : '📱 UPI'}
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {order.items.map((item, i) => (
                  <div key={i} className="flex items-center gap-2.5">
                    <div className="size-7 sm:size-8 rounded-lg bg-orange-50 border border-orange-100 flex items-center justify-center shrink-0">
                      <span className="text-orange-600 font-bold" style={{ fontSize: '0.65rem' }}>
                        {item.quantity}×
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-stone-800 text-xs sm:text-sm font-medium line-clamp-1">{item.name}</p>
                      {item.selectedVariant && (
                        <p className="text-stone-400 text-xs">{item.selectedVariant.name}</p>
                      )}
                    </div>
                    <span className="text-stone-900 font-semibold text-xs sm:text-sm shrink-0">
                      ₹{(item.price * item.quantity).toFixed(0)}
                    </span>
                  </div>
                ))}

                <div className="pt-2.5 mt-1 border-t border-stone-100 flex items-center justify-between">
                  <span className="font-bold text-stone-900 text-sm">Total</span>
                  <span className="font-bold text-orange-600 text-sm sm:text-base">
                    ₹{order.totalAmount.toFixed(0)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ── Estimated time (pending only) ──────────────────────────────── */}
          {order?.status === 'pending' && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2.5 bg-amber-50 border border-amber-100 rounded-xl px-3.5 py-3"
            >
              <Flame className="size-4 text-amber-500 shrink-0" />
              <p className="text-xs sm:text-sm text-amber-700">
                Estimated wait: <span className="font-semibold">5–10 minutes</span>. We'll get it ready ASAP!
              </p>
            </motion.div>
          )}

          {/* ── CTA: Completed ─────────────────────────────────────────────── */}
          {isCompleted && (
            <motion.button
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              whileTap={{ scale: 0.97 }}
              onClick={onClose}
              className="w-full py-3.5 sm:py-4 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-2xl shadow-lg shadow-orange-200/50 transition-all flex items-center justify-center gap-2"
            >
              <Sparkles className="size-4 sm:size-5" />
              <span className="font-bold text-sm sm:text-base">Order Again</span>
            </motion.button>
          )}

          {/* ── CTA: Cancelled ─────────────────────────────────────────────── */}
          {isCancelled && (
            <motion.button
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              whileTap={{ scale: 0.97 }}
              onClick={onClose}
              className="w-full py-3.5 sm:py-4 bg-stone-900 hover:bg-stone-800 text-white rounded-2xl font-bold shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <ArrowLeft className="size-4 sm:size-5" />
              <span className="text-sm sm:text-base">Back to Menu</span>
            </motion.button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
