import { useState } from 'react';

const STORAGE_KEY = 'alpha_order_tracked_ids';

function readStorage(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v: unknown) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writeStorage(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    /* ignore quota errors */
  }
}

export function useTrackedOrders() {
  const [trackedIds, setTrackedIds] = useState<string[]>(readStorage);

  /** Add (or bump to top) an order ID. Keeps latest 30 max. */
  const addTrackedOrder = (orderId: string) => {
    setTrackedIds((prev) => {
      const next = [orderId, ...prev.filter((id) => id !== orderId)].slice(0, 30);
      writeStorage(next);
      return next;
    });
  };

  /** Remove a single order ID from the list. */
  const removeTrackedOrder = (orderId: string) => {
    setTrackedIds((prev) => {
      const next = prev.filter((id) => id !== orderId);
      writeStorage(next);
      return next;
    });
  };

  return { trackedIds, addTrackedOrder, removeTrackedOrder };
}
