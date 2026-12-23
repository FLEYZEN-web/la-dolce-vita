import { useCallback, useEffect, useMemo, useState } from 'react';
import { CartItem, Dish, OrderRecord, ReservationRecord } from '../types/menu';
import {
  generateSecureDigits,
  sanitizeDate,
  sanitizePhone,
  sanitizeTableNumber,
  sanitizeText,
  validateStoredCart,
  validateStoredOrders,
  validateStoredReservations,
} from '../utils/security';

const CART_KEY = 'ldv_cart_v1';
const ORDERS_KEY = 'ldv_orders_v1';
const RESERVATIONS_KEY = 'ldv_reservations_v1';

function readValidatedStorage<T>(key: string, validator: (raw: unknown) => T, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return validator(parsed);
  } catch {
    // Purge corrupted JSON cleanly so app never fails
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
    return fallback;
  }
}

export function useRestaurantState() {
  const [items, setItems] = useState<CartItem[]>(() =>
    readValidatedStorage(CART_KEY, validateStoredCart, [])
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    readValidatedStorage(ORDERS_KEY, validateStoredOrders, [])
  );
  const [reservations, setReservations] = useState<ReservationRecord[]>(() =>
    readValidatedStorage(RESERVATIONS_KEY, validateStoredReservations, [])
  );

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // Ignore
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(RESERVATIONS_KEY, JSON.stringify(reservations));
    } catch {
      // Ignore
    }
  }, [reservations]);

  const addToCart = useCallback((dish: Dish, selectedOptionIds: string[] = [], note?: string) => {
    const chosenOptions = dish.customizations.filter((c) => selectedOptionIds.includes(c.id));
    const sortedIds = chosenOptions.map((c) => c.id).sort();
    const safeNote = sanitizeText(note, 160);
    const key = `${dish.id}::${sortedIds.join(',')}::${safeNote}`;
    const optionsTotal = chosenOptions.reduce((sum, opt) => sum + opt.priceDelta, 0);

    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
        );
      }
      if (prev.length >= 30) return prev;
      return [
        ...prev,
        {
          key,
          dishId: dish.id,
          slideId: dish.slideId,
          dishName: dish.name,
          dishImage: dish.image,
          unitPrice: dish.price,
          selectedOptionIds: sortedIds,
          selectedOptionLabels: chosenOptions.map((c) => c.label),
          optionsTotal,
          quantity: 1,
          note: safeNote || undefined,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((key: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((item) =>
          item.key === key
            ? { ...item, quantity: Math.min(20, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const totalCount = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);
  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + Math.max(0, i.unitPrice + i.optionsTotal) * i.quantity, 0),
    [items]
  );

  const placeOrder = useCallback(
    (tableNumber: string, guestName: string, includeService = true): OrderRecord => {
      const serviceCharge = includeService ? Number((subtotal * 0.1).toFixed(2)) : 0;
      const order: OrderRecord = {
        id: `LDV-${generateSecureDigits(4)}`,
        createdAt: new Date().toISOString(),
        tableNumber: sanitizeTableNumber(tableNumber),
        guestName: sanitizeText(guestName, 60),
        items: [...items],
        serviceCharge,
        total: Number((subtotal + serviceCharge).toFixed(2)),
        estimatedMinutes: Math.max(12, Math.min(32, 10 + items.length * 4)),
        status: 'received',
      };
      setOrders((prev) => [order, ...prev].slice(0, 8));
      setItems([]);
      return order;
    },
    [items, subtotal]
  );

  const advanceOrderStatus = useCallback((orderId: string, status: OrderRecord['status']) => {
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
  }, []);

  const createReservation = useCallback(
    (payload: Omit<ReservationRecord, 'id' | 'code' | 'createdAt'>): ReservationRecord => {
      const code = `MIL-${generateSecureDigits(5)}`;
      const rec: ReservationRecord = {
        date: sanitizeDate(payload.date),
        time: /^\d{2}:\d{2}$/.test(payload.time) ? payload.time : '20:30',
        guests: Math.max(1, Math.min(12, Math.floor(payload.guests))),
        seating: payload.seating,
        name: sanitizeText(payload.name, 60),
        phone: sanitizePhone(payload.phone),
        notes: sanitizeText(payload.notes, 160) || undefined,
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : code,
        code,
        createdAt: new Date().toISOString(),
      };
      setReservations((prev) => [rec, ...prev].slice(0, 5));
      return rec;
    },
    []
  );

  return {
    items,
    orders,
    reservations,
    totalCount,
    subtotal,
    addToCart,
    updateQuantity,
    removeItem,
    clearCart,
    placeOrder,
    advanceOrderStatus,
    createReservation,
  };
}
