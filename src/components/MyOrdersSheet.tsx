import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Order } from '../types';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from './ui/sheet';
import { ScrollArea } from './ui/scroll-area';
import {
  Receipt, Clock, ChefHat, Bell, Banknote, XCircle,
  PackageSearch, ArrowRight, Trash2, Coffee,
} from 'lucide-react';

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_CFG: Record<
  string,
  { label: string; textColor: string; bg: string; icon: React.ElementType; pulse?: boolean }
> = {
  pending: {
    label: 'Waiting',
    textColor: 'text-amber-700',
    bg: 'bg-amber-50 border-amber-200',
    icon: Clock,
    pulse: true,
  },
  preparing: {
    label: 'Preparing',
    textColor: 'text-orange-700',
    bg: 'bg-orange-50 border-orange-200',
    icon: ChefHat,
    pulse: true,
  },
  ready: {
    label: 'Ready! 🎉',
    textColor: 'text-green-700',
    bg: 'bg-green-50 border-green-200',
    icon: Bell,
    pulse: true,
  },
  completed: {
    label: 'Completed',
    textColor: 'text-emerald-700',
    bg: 'bg-emerald-50 border-emerald-200',
    icon: Banknote,
  },
  archived: {
    label: 'Archived',
    textColor: 'text-stone-600',
    bg: 'bg-stone-100 border-stone-200',
    icon: Banknote,
  },
  cancelled: {
    label: 'Cancelled',
    textColor: 'text-red-600',
    bg: 'bg-red-50 border-red-200',
    icon: XCircle,
  },
};

const ACTIVE_STATUSES = new Set(['pending', 'preparing', 'ready']);

function formatDate(ts: number) {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface MyOrdersSheetProps {
  isOpen: boolean;
  onClose: () => void;
  trackedIds: string[];
  orders: Order[];
  onTrackOrder: (orderId: string) => void;
  onRemoveTracked: (orderId: string) => void;
}

export function MyOrdersSheet({
  isOpen, onClose, trackedIds, orders, onTrackOrder, onRemoveTracked,
}: MyOrdersSheetProps) {
  const enriched = trackedIds.map((id) => ({
    id,
    order: orders.find((o) => o.id === id) ?? null,
  }));

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent
        side="bottom"
        className="rounded-t-3xl border-t border-stone-200 p-0 flex flex-col"
        style={{ maxHeight: '82vh' }}
      >
        {/* Handle bar */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-stone-200" />
        </div>

        {/* Header */}
        <SheetHeader className="px-5 pt-2 pb-4 border-b border-stone-100">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-orange-50 flex items-center justify-center">
              <Receipt className="size-5 text-orange-600" />
            </div>
            <div className="text-left">
              <SheetTitle className="text-stone-900">My Orders</SheetTitle>
              <SheetDescription className="text-stone-400 text-sm">
                {trackedIds.length} saved order{trackedIds.length !== 1 ? 's' : ''}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Body */}
        {trackedIds.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-16 px-6 gap-4">
            <div className="size-20 rounded-3xl bg-stone-50 border border-stone-100 flex items-center justify-center">
              <PackageSearch className="size-10 text-stone-300" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-stone-700">No tracked orders</p>
              <p className="text-sm text-stone-400 mt-1">Orders you place will appear here for easy re-tracking</p>
            </div>
          </div>
        ) : (
          <ScrollArea className="flex-1">
            <div className="px-4 py-4 space-y-3">
              <AnimatePresence initial={false}>
                {enriched.map(({ id, order }, idx) => {
                  const cfg = order ? (STATUS_CFG[order.status] ?? STATUS_CFG.pending) : null;
                  const Icon = cfg?.icon ?? PackageSearch;
                  const isActive = order ? ACTIVE_STATUSES.has(order.status) : false;
                  const isDone = order ? ['completed', 'archived', 'cancelled'].includes(order.status) : false;

                  return (
                    <motion.div
                      key={id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0, transition: { delay: idx * 0.04 } }}
                      exit={{ opacity: 0, x: -24, height: 0, marginBottom: 0 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className={`rounded-2xl border p-4 flex items-center gap-3 ${
                        isActive ? 'bg-white border-orange-100 shadow-sm shadow-orange-50' : 'bg-stone-50 border-stone-100'
                      }`}
                    >
                      {/* Status icon */}
                      <div className={`size-11 rounded-xl border flex items-center justify-center shrink-0 relative ${
                        cfg ? cfg.bg : 'bg-stone-100 border-stone-200'
                      }`}>
                        <Icon className={`size-5 ${cfg ? cfg.textColor : 'text-stone-400'}`} />
                        {/* Pulse ring for active orders */}
                        {cfg?.pulse && (
                          <motion.div
                            animate={{ scale: [1, 1.7], opacity: [0.5, 0] }}
                            transition={{ repeat: Infinity, duration: 1.6, ease: 'easeOut' }}
                            className={`absolute inset-0 rounded-xl border-2 ${
                              order?.status === 'ready' ? 'border-green-400' : 'border-orange-400'
                            }`}
                          />
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-sm font-bold text-stone-900">
                            #{id.slice(0, 8).toUpperCase()}
                          </span>
                          {cfg && (
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.textColor}`}>
                              {cfg.label}
                            </span>
                          )}
                          {!order && (
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200">
                              Not found
                            </span>
                          )}
                        </div>
                        {order ? (
                          <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">
                            {order.customerName} · ₹{order.totalAmount.toFixed(0)}
                            {order.createdAt ? ` · ${formatDate(order.createdAt)}` : ''}
                            {' · '}{order.items.length} item{order.items.length !== 1 ? 's' : ''}
                          </p>
                        ) : (
                          <p className="text-xs text-stone-400 mt-0.5">Data unavailable — may have expired</p>
                        )}
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {order && (
                          <motion.button
                            whileTap={{ scale: 0.93 }}
                            onClick={() => { onTrackOrder(id); onClose(); }}
                            className={`flex items-center gap-1.5 pl-3 pr-2 py-2 rounded-xl text-sm font-semibold transition-colors ${
                              isActive
                                ? 'bg-orange-600 hover:bg-orange-700 text-white shadow-sm shadow-orange-200'
                                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                            }`}
                          >
                            {isActive ? 'Track' : 'View'}
                            <ArrowRight className="size-3.5" />
                          </motion.button>
                        )}
                        <motion.button
                          whileTap={{ scale: 0.9 }}
                          onClick={() => onRemoveTracked(id)}
                          title="Remove from list"
                          className="size-8 flex items-center justify-center rounded-xl text-stone-300 hover:text-red-400 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="size-3.5" />
                        </motion.button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              <p className="text-center text-xs text-stone-300 pt-2 pb-1">
                Tap <Trash2 className="inline size-3 mx-0.5" /> to remove an order from this list
              </p>
            </div>
          </ScrollArea>
        )}
      </SheetContent>
    </Sheet>
  );
}
