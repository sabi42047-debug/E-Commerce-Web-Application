export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export const ORDER_STATUS_META: Record<
  string,
  { label: string; textClass: string; borderClass: string }
> = {
  confirmed: {
    label: 'Confirmed',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#1E40AF]/25 bg-[#1E40AF]/5',
  },
  preparing: {
    label: 'Preparing',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-700/25 bg-amber-50',
  },
  shipped: {
    label: 'In Transit',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#1E40AF]/30 bg-[#1E40AF]/8',
  },
  delivered: {
    label: 'Delivered',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-700/25 bg-emerald-50',
  },
  cancelled: {
    label: 'Cancelled',
    textClass: 'text-red-800',
    borderClass: 'border-red-700/25 bg-red-50',
  },
};

export const FREE_SHIPPING_THRESHOLD_CENTS = 25000;
export const FLAT_SHIPPING_CENTS = 1800;
