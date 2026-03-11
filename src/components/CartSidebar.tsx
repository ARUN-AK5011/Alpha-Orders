import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CartItem, PaymentMethod } from '../types';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from './ui/sheet';
import { Button } from './ui/button';
import { ScrollArea } from './ui/scroll-area';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Minus, Plus, Trash2, ShoppingBag, Loader2, ArrowRight, User } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';

interface CartSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onCheckout: (customerName: string, paymentMethod: PaymentMethod) => void;
  isPlacingOrder?: boolean;
}

export function CartSidebar({
  isOpen, onClose, cart, onUpdateQuantity, onRemoveItem, onCheckout, isPlacingOrder = false,
}: CartSidebarProps) {
  const [customerName, setCustomerName] = useState('');
  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const itemCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  const handleCheckout = () => {
    if (customerName.trim()) {
      onCheckout(customerName, 'pending');
      setCustomerName('');
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-[420px] flex flex-col p-0 bg-white border-l border-stone-100">
        {/* Header */}
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-stone-100">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-orange-50 flex items-center justify-center">
              <ShoppingBag className="size-5 text-orange-600" />
            </div>
            <div>
              <SheetTitle className="text-stone-900">Your Order</SheetTitle>
              <SheetDescription className="text-stone-400 text-sm">
                {itemCount > 0 ? `${itemCount} item${itemCount !== 1 ? 's' : ''} in cart` : 'No items yet'}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {cart.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="h-full flex flex-col items-center justify-center text-stone-400 px-6 gap-4"
            >
              <div className="size-24 rounded-2xl bg-stone-50 flex items-center justify-center">
                <ShoppingBag className="size-12 text-stone-200" />
              </div>
              <div className="text-center">
                <p className="font-medium text-stone-600">Your cart is empty</p>
                <p className="text-sm text-stone-400 mt-1">Add items from the menu to get started</p>
              </div>
              <Button
                variant="outline"
                onClick={onClose}
                className="border-stone-200 text-stone-600 hover:bg-stone-50"
              >
                Browse Menu
              </Button>
            </motion.div>
          ) : (
            <ScrollArea className="h-full">
              <div className="px-6 py-4 space-y-4">
                <AnimatePresence initial={false}>
                  {cart.map(item => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, x: 20, height: 0 }}
                      animate={{ opacity: 1, x: 0, height: 'auto' }}
                      exit={{ opacity: 0, x: -20, height: 0 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="flex gap-3 bg-stone-50 rounded-2xl p-3"
                    >
                      {/* Image */}
                      <div className="size-16 rounded-xl overflow-hidden bg-stone-200 shrink-0">
                        <ImageWithFallback
                          src={item.imageUrl}
                          alt={item.name}
                          className="size-full object-cover"
                        />
                      </div>
                      {/* Details */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex justify-between items-start gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-stone-900 leading-snug line-clamp-1">{item.name}</p>
                            {item.selectedVariant && (
                              <p className="text-xs text-stone-400 mt-0.5">{item.selectedVariant.name}</p>
                            )}
                          </div>
                          <p className="font-bold text-stone-900 shrink-0">₹{(item.price * item.quantity).toFixed(0)}</p>
                        </div>
                        <div className="flex items-center justify-between mt-2">
                          {/* Qty controls */}
                          <div className="flex items-center gap-1 bg-white rounded-lg border border-stone-200 shadow-sm">
                            <motion.button
                              whileTap={{ scale: 0.88 }}
                              className="size-7 flex items-center justify-center text-stone-500 hover:text-stone-900 hover:bg-stone-50 rounded-md transition-colors"
                              onClick={() => onUpdateQuantity(item.id, -1)}
                            >
                              <Minus className="size-3" />
                            </motion.button>
                            <span className="w-6 text-center text-sm font-bold text-stone-900">{item.quantity}</span>
                            <motion.button
                              whileTap={{ scale: 0.88 }}
                              className="size-7 flex items-center justify-center text-stone-500 hover:text-stone-900 hover:bg-stone-50 rounded-md transition-colors"
                              onClick={() => onUpdateQuantity(item.id, 1)}
                            >
                              <Plus className="size-3" />
                            </motion.button>
                          </div>
                          {/* Remove */}
                          <motion.button
                            whileTap={{ scale: 0.88 }}
                            onClick={() => onRemoveItem(item.id)}
                            className="size-7 flex items-center justify-center text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="size-3.5" />
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </ScrollArea>
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="px-6 pb-6 pt-4 border-t border-stone-100 space-y-4 bg-white"
          >
            {/* Customer name */}
            <div className="space-y-1.5">
              <Label htmlFor="cart-name" className="text-stone-600 text-sm flex items-center gap-1.5">
                <User className="size-3.5" /> Your name
              </Label>
              <Input
                id="cart-name"
                placeholder="e.g. Riya Sharma"
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleCheckout()}
                className="bg-stone-50 border-stone-200 rounded-xl h-10"
              />
            </div>

            {/* Total */}
            <div className="flex items-center justify-between bg-stone-50 rounded-xl px-4 py-3">
              <span className="text-stone-600">Total</span>
              <span className="font-bold text-stone-900">₹{total.toFixed(0)}</span>
            </div>

            {/* Place Order */}
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={handleCheckout}
              disabled={!customerName.trim() || isPlacingOrder}
              className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-medium transition-all ${
                customerName.trim() && !isPlacingOrder
                  ? 'bg-orange-600 hover:bg-orange-700 text-white shadow-lg shadow-orange-100'
                  : 'bg-stone-100 text-stone-400 cursor-not-allowed'
              }`}
            >
              {isPlacingOrder ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Placing Order...
                </>
              ) : (
                <>
                  Place Order
                  <ArrowRight className="size-4" />
                </>
              )}
            </motion.button>
          </motion.div>
        )}
      </SheetContent>
    </Sheet>
  );
}
