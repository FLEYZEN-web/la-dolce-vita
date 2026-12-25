/** €18 or €18.50: whole prices stay whole, as on a printed menu. */
export function formatPrice(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return `€${Number.isInteger(rounded) ? rounded : rounded.toFixed(2)}`;
}
