import { FormEvent, useState } from 'react';
import { PlusCircle, X } from 'lucide-react';
import { CreateEventPayload } from '../api/endpoints';
import { EventCategory, EventItem } from '../types';

const CATEGORIES: EventCategory[] = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'];

function toLocalDateTimeInput(isoString: string): string {
  const date = new Date(isoString);
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

interface CreateEventFormProps {
  onCreate: (payload: CreateEventPayload) => Promise<void>;
  isSubmitting: boolean;
}

export function CreateEventForm({ onCreate, isSubmitting }: CreateEventFormProps) {
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<EventCategory>('CONCERT');
  const [dateTime, setDateTime] = useState('');
  const [ticketPrice, setTicketPrice] = useState('');
  const [seatsAvailable, setSeatsAvailable] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onCreate({
      eventCode,
      name,
      venue,
      category,
      dateTime,
      ticketPrice: Number(ticketPrice),
      seatsAvailable: Number(seatsAvailable),
    });
    setEventCode('');
    setName('');
    setVenue('');
    setCategory('CONCERT');
    setDateTime('');
    setTicketPrice('');
    setSeatsAvailable('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-lg font-bold text-slate-900">Create New Event</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="create-event-code" className="block text-sm font-medium text-slate-700">
            Event code
          </label>
          <input
            id="create-event-code"
            type="text"
            required
            value={eventCode}
            onChange={(e) => setEventCode(e.target.value)}
            placeholder="CON-2026-01"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="create-event-name" className="block text-sm font-medium text-slate-700">
            Event name
          </label>
          <input
            id="create-event-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Summer Jazz"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="create-venue" className="block text-sm font-medium text-slate-700">
            Venue
          </label>
          <input
            id="create-venue"
            type="text"
            required
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Grand Arena"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="create-category" className="block text-sm font-medium text-slate-700">
            Category
          </label>
          <select
            id="create-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as EventCategory)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="create-date-time" className="block text-sm font-medium text-slate-700">
            Date & time
          </label>
          <input
            id="create-date-time"
            type="datetime-local"
            required
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="create-ticket-price" className="block text-sm font-medium text-slate-700">
            Ticket price
          </label>
          <input
            id="create-ticket-price"
            type="number"
            min="0"
            step="0.01"
            required
            value={ticketPrice}
            onChange={(e) => setTicketPrice(e.target.value)}
            placeholder="50"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="create-seats" className="block text-sm font-medium text-slate-700">
            Initial seats
          </label>
          <input
            id="create-seats"
            type="number"
            min="0"
            step="1"
            required
            value={seatsAvailable}
            onChange={(e) => setSeatsAvailable(e.target.value)}
            placeholder="100"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" />
            {isSubmitting ? 'Creating...' : 'Create Event'}
          </button>
        </div>
      </div>
    </form>
  );
}

interface EditEventModalProps {
  event: EventItem;
  onClose: () => void;
  onSave: (id: string, payload: Partial<CreateEventPayload>) => Promise<void>;
  isSubmitting: boolean;
}

export function EditEventModal({ event, onClose, onSave, isSubmitting }: EditEventModalProps) {
  const [eventCode, setEventCode] = useState(event.eventCode);
  const [name, setName] = useState(event.name);
  const [venue, setVenue] = useState(event.venue);
  const [category, setCategory] = useState<EventCategory>(event.category);
  const [dateTime, setDateTime] = useState(toLocalDateTimeInput(event.dateTime));
  const [ticketPrice, setTicketPrice] = useState(String(event.ticketPrice));
  const [seatsAvailable, setSeatsAvailable] = useState(String(event.seatsAvailable));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSave(event.id, {
      eventCode,
      name,
      venue,
      category,
      dateTime,
      ticketPrice: Number(ticketPrice),
      seatsAvailable: Number(seatsAvailable),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-event-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="edit-event-title" className="text-lg font-bold text-slate-900">
            Edit Event
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-event-code" className="block text-sm font-medium text-slate-700">
              Edit event code
            </label>
            <input
              id="edit-event-code"
              type="text"
              required
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="edit-event-name" className="block text-sm font-medium text-slate-700">
              Edit event name
            </label>
            <input
              id="edit-event-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="edit-venue" className="block text-sm font-medium text-slate-700">
              Edit venue
            </label>
            <input
              id="edit-venue"
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="edit-category" className="block text-sm font-medium text-slate-700">
              Edit category
            </label>
            <select
              id="edit-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as EventCategory)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="edit-date-time" className="block text-sm font-medium text-slate-700">
              Edit date & time
            </label>
            <input
              id="edit-date-time"
              type="datetime-local"
              required
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="edit-ticket-price" className="block text-sm font-medium text-slate-700">
              Edit ticket price
            </label>
            <input
              id="edit-ticket-price"
              type="number"
              min="0"
              step="0.01"
              required
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="edit-seats" className="block text-sm font-medium text-slate-700">
              Edit seats available
            </label>
            <input
              id="edit-seats"
              type="number"
              min="0"
              step="1"
              required
              value={seatsAvailable}
              onChange={(e) => setSeatsAvailable(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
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
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
