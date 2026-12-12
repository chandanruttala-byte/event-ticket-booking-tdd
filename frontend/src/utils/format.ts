import { EventCategory } from '../types';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatDateTime(isoString: string): string {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(isoString));
}

export function isEventStarted(isoString: string): boolean {
  return new Date(isoString).getTime() <= Date.now();
}

export const CATEGORY_BADGE_STYLES: Record<EventCategory, string> = {
  CONCERT: 'bg-violet-50 text-violet-700 border-violet-200',
  CONFERENCE: 'bg-sky-50 text-sky-700 border-sky-200',
  SPORTS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  THEATRE: 'bg-amber-50 text-amber-700 border-amber-200',
};
