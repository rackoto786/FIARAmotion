import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import { format, parseISO, isValid } from 'date-fns';
import { fr } from 'date-fns/locale';

export function formatDateFr(date: string | Date | null | undefined): string {
  if (typeof date === 'string') {
    const parts = date.split('T')[0].split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
  }
  const d = new Date(date as any);
  if (isNaN(d.getTime())) return '-';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatFullDateFr(date: string | Date | null | undefined): string {
  if (!date) return '-';
  const d = typeof date === 'string' ? parseISO(date.split('T')[0]) : date;
  if (!isValid(d)) return '-';

  const formatted = format(d, 'eeee dd MMMM yyyy', { locale: fr });
  // Capitalize first letter (Day of week)
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatCurrency(amount: number | null | undefined): string {
  if (amount === undefined || amount === null) return '-';
  return new Intl.NumberFormat('fr-DZ', {
    style: 'currency',
    currency: 'MGA', // Using MGA for Ariary
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount).replace('MGA', 'Ar');
}

export function generateUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback for non-secure contexts (http)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}
