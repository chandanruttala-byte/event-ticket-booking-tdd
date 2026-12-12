import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { ApiError } from '../api/client';
import { bookingsApi } from '../api/endpoints';
import { EventItem } from '../types';
import { formatCurrency } from '../utils/format';

interface BookTicketModalProps {
  event: EventItem;
  onClose: () => void;
  onBooked: (event: EventItem, ticketsBooked: number) => void;
}

export function BookTicketModal({ event, onClose, onBooked }: BookTicketModalProps) {
  const [tickets, setTickets] = useState<string>('1');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedTickets = Number(tickets);
  const isValidCount =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 && parsedTickets <= event.seatsAvailable;
  const totalPrice = isValidCount ? parsedTickets * event.ticketPrice : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidCount) {
      setError(`Enter a whole number between 1 and ${event.seatsAvailable}.`);
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      await bookingsApi.book(event.id, parsedTickets);
      onBooked(event, parsedTickets);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Booking failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 id="book-modal-title" className="text-lg font-bold text-slate-900">
              Book Tickets
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-600">
            <div className="flex justify-between">
              <span>Price per ticket</span>
              <span className="font-semibold text-slate-900">{formatCurrency(event.ticketPrice)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>Available seats</span>
              <span className="font-semibold text-slate-900">{event.seatsAvailable}</span>
            </div>
          </div>

          <div>
            <label htmlFor="ticket-quantity" className="block text-sm font-medium text-slate-700">
              Number of tickets
            </label>
            <input
              id="ticket-quantity"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              required
              value={tickets}
              onChange={(e) => setTickets(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="text-sm font-medium text-slate-700">Total price</span>
            <span className="text-xl font-bold text-indigo-600">{formatCurrency(totalPrice)}</span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
