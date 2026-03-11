export interface ProductVariant {
  id: string;
  name: string;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  available: boolean;
  variants?: ProductVariant[];
  updatedAt?: number;
}

export interface CartItem extends Product {
  quantity: number;
  selectedVariant?: ProductVariant;
}

export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled' | 'archived';

export type PaymentMethod = 'cash' | 'upi' | 'pending';

export interface Order {
  id: string;
  customerName: string;
  items: CartItem[];
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  createdAt: number; // Timestamp
  updatedAt?: number;
  isDeleted?: boolean;
  isArchived?: boolean;
  archivedAt?: number;
}

export interface LogEntry {
  id: string;
  action: string;
  details: string;
  timestamp: number;
}
