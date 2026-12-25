import { CartItem, OrderRecord, ReservationRecord } from '../types/menu';
import { getDishById } from '../data/menuData';

const MAX_QUANTITY = 20;
const MAX_CART_ITEMS = 30;
const MAX_ORDERS = 8;
const MAX_RESERVATIONS = 5;

const ALLOWED_STATUSES = new Set<OrderRecord['status']>([
  'received',
  'preparing',
  'plating',
  'served',
]);

const ALLOWED_SEATINGS = new Set<ReservationRecord['seating']>([
  'salon',
  'chef-counter',
  'terrace',
]);

/** Strip control and invisible direction characters, angle brackets, and enforce strict max length */
export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u2069\uFEFF<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/** Strict alphanumeric table number (e.g., "07", "12A") */
export function sanitizeTableNumber(value: unknown): string {
  if (typeof value !== 'string') return '07';
  const cleaned = value.replace(/[^0-9A-Za-z-]/g, '').slice(0, 6);
  return cleaned || '07';
}

/** Strict phone characters only (+, digits, spaces, parentheses, hyphens) */
export function sanitizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[^0-9+\-()\s]/g, '').trim().slice(0, 24);
}

/** YYYY-MM-DD in the guest's own time zone. toISOString() would shift the day near midnight. */
export function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}

/** The restaurant is closed on Mondays. */
export function isRestDay(date: string): boolean {
  return new Date(`${date}T12:00`).getDay() === 1;
}

/** A real calendar day in YYYY-MM-DD form: 2027-02-31 does not pass. */
export function sanitizeDate(value: unknown): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T12:00`);
    if (!Number.isNaN(parsed.getTime()) && isoDate(parsed) === value) return value;
  }
  return isoDate(addDays(new Date(), 1));
}

/** A parseable timestamp that is not in the future. */
function sanitizeTimestamp(value: unknown): string {
  const time = typeof value === 'string' ? Date.parse(value) : NaN;
  return new Date(Number.isNaN(time) ? Date.now() : Math.min(time, Date.now())).toISOString();
}

/** Proper Russian pluralization for guest count (1 гость, 2 гостя, 5 гостей) */
export function formatRuGuests(count: number): string {
  const abs = Math.abs(Math.floor(count));
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${abs} гостей`;
  if (mod10 === 1) return `${abs} гость`;
  if (mod10 >= 2 && mod10 <= 4) return `${abs} гостя`;
  return `${abs} гостей`;
}

/**
 * Re-validates untrusted localStorage CartItem[] against our immutable dish catalog:
 * - Rejects unknown dishIds, invalid options, negative quantities, or tampered prices
 * - Always re-derives unitPrice, optionsTotal, and localized labels from trusted catalog data
 */
export function validateStoredCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const valid: CartItem[] = [];

  for (const entry of raw.slice(0, MAX_CART_ITEMS)) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const dishId = typeof obj.dishId === 'string' ? obj.dishId : '';
    const dish = getDishById(dishId);
    if (!dish) continue;

    const rawQty = typeof obj.quantity === 'number' && Number.isFinite(obj.quantity) ? Math.floor(obj.quantity) : 0;
    if (rawQty < 1) continue;
    const quantity = Math.min(MAX_QUANTITY, rawQty);

    const rawOptIds = Array.isArray(obj.selectedOptionIds)
      ? obj.selectedOptionIds.filter((id): id is string => typeof id === 'string')
      : [];
    const trustedOptions = dish.customizations.filter((c) => rawOptIds.includes(c.id));
    const sortedIds = trustedOptions.map((c) => c.id).sort();
    const optionsTotal = trustedOptions.reduce((sum, opt) => sum + opt.priceDelta, 0);
    const note = sanitizeText(obj.note, 160) || undefined;
    const key = `${dish.id}::${sortedIds.join(',')}::${note ?? ''}`;

    valid.push({
      key,
      dishId: dish.id,
      slideId: dish.slideId,
      dishName: dish.name,
      unitPrice: dish.price,
      selectedOptionIds: sortedIds,
      selectedOptionLabels: trustedOptions.map((c) => c.label),
      optionsTotal,
      quantity,
      note,
    });
  }

  return valid;
}

/** Re-validates untrusted localStorage OrderRecord[] against catalog & strict bounds */
export function validateStoredOrders(raw: unknown): OrderRecord[] {
  if (!Array.isArray(raw)) return [];
  const valid: OrderRecord[] = [];

  for (const entry of raw.slice(0, MAX_ORDERS)) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const items = validateStoredCart(obj.items);
    if (items.length === 0) continue;

    const status =
      typeof obj.status === 'string' && ALLOWED_STATUSES.has(obj.status as OrderRecord['status'])
        ? (obj.status as OrderRecord['status'])
        : 'received';

    const itemsSubtotal = items.reduce(
      (sum, it) => sum + Math.max(0, it.unitPrice + it.optionsTotal) * it.quantity,
      0
    );
    const rawService =
      typeof obj.serviceCharge === 'number' && Number.isFinite(obj.serviceCharge) && obj.serviceCharge >= 0
        ? Math.min(itemsSubtotal * 0.25, obj.serviceCharge)
        : 0;

    const id = sanitizeText(obj.id, 16);
    if (!/^LDV-\d{4}$/.test(id)) continue;

    valid.push({
      id,
      createdAt: sanitizeTimestamp(obj.createdAt),
      tableNumber: sanitizeTableNumber(obj.tableNumber),
      guestName: sanitizeText(obj.guestName, 60),
      items,
      serviceCharge: Number(rawService.toFixed(2)),
      total: Number((itemsSubtotal + rawService).toFixed(2)),
      estimatedMinutes: Math.max(10, Math.min(45, 10 + items.length * 4)),
      status,
    });
  }

  return valid;
}

/** Re-validates untrusted localStorage ReservationRecord[] against strict bounds */
export function validateStoredReservations(raw: unknown): ReservationRecord[] {
  if (!Array.isArray(raw)) return [];
  const valid: ReservationRecord[] = [];

  for (const entry of raw.slice(0, MAX_RESERVATIONS)) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const code = sanitizeText(obj.code, 16);
    const name = sanitizeText(obj.name, 60);
    const phone = sanitizePhone(obj.phone);
    if (!/^MIL-\d{5}$/.test(code) || !name || !phone) continue;

    const guests =
      typeof obj.guests === 'number' && Number.isFinite(obj.guests)
        ? Math.max(1, Math.min(12, Math.floor(obj.guests)))
        : 2;

    const seating =
      typeof obj.seating === 'string' && ALLOWED_SEATINGS.has(obj.seating as ReservationRecord['seating'])
        ? (obj.seating as ReservationRecord['seating'])
        : 'salon';

    valid.push({
      id: sanitizeText(obj.id, 48) || code,
      code,
      date: sanitizeDate(obj.date),
      time: typeof obj.time === 'string' && /^\d{2}:\d{2}$/.test(obj.time) ? obj.time : '20:30',
      guests,
      seating,
      name,
      phone,
      notes: sanitizeText(obj.notes, 160) || undefined,
      createdAt: sanitizeTimestamp(obj.createdAt),
    });
  }

  return valid;
}

/** Cryptographically stronger random code generator (with Math.random fallback) */
export function generateSecureDigits(length: number): string {
  const digits: number[] = [];
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint32Array(length);
    crypto.getRandomValues(buf);
    for (let i = 0; i < length; i++) {
      digits.push(buf[i] % 10);
    }
    if (digits[0] === 0) digits[0] = (digits[0] % 9) + 1;
    return digits.join('');
  }
  const min = Math.pow(10, length - 1);
  return String(Math.floor(min + Math.random() * (9 * min)));
}
