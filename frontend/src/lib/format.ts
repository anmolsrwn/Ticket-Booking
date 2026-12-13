/** Display currency for prices: Indian rupees. The API deals in integer minor units (paise). */
export const CURRENCY = 'INR';

const priceFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: CURRENCY });
const dateFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const wholeFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: CURRENCY, maximumFractionDigits: 0 });

/** e.g. 149900 paise -> "₹1,499", and 4999 -> "₹49.99" (paise only when there are some). */
export function formatPrice(paise: number): string {
  return paise % 100 === 0 ? wholeFormat.format(paise / 100) : priceFormat.format(paise / 100);
}

/** Shows an ISO time in the viewer's own time zone. */
export function formatDateTime(iso: string): string {
  return dateFormat.format(new Date(iso));
}

const PRICE_PATTERN = /^\d+(\.\d{1,2})?$/;

/** Parses a price typed by a person ("25", "25.5", "25.50") into cents, or null if it is not one. */
export function parsePriceToCents(input: string): number | null {
  const text = input.trim();
  if (!PRICE_PATTERN.test(text)) return null;
  return Math.round(Number(text) * 100);
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Cents as an editable price, e.g. 4999 -> "49.99". */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** An ISO time as a datetime-local value in the viewer's time zone, e.g. "2099-03-01T18:30". */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
