import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { ApiError } from '../api/client';
import { bookingsApi, CreateEventPayload, eventsApi } from '../api/endpoints';
import { CreateEventForm, EditEventModal } from '../components/AdminEventForm';
import { Navbar } from '../components/Navbar';
import { AdminBookingItem, EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatAdditions, setSeatAdditions] = useState<Record<string, string>>({});

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [eventsRes, bookingsRes] = await Promise.all([
        eventsApi.listUpcoming(),
        bookingsApi.listAll(),
      ]);
      setEvents(eventsRes.events ?? []);
      setBookings(bookingsRes.bookings ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleCreate = async (payload: CreateEventPayload) => {
    setError('');
    setSuccessMessage('');
    setIsSubmitting(true);
    try {
      const res = await eventsApi.create(payload);
      setEvents((prev) => [...prev, res.event]);
      setSuccessMessage(`Created event "${res.event.name}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create event.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdate = async (id: string, payload: Partial<CreateEventPayload>) => {
    setError('');
    setSuccessMessage('');
    setIsSubmitting(true);
    try {
      const res = await eventsApi.update(id, payload);
      setEvents((prev) => prev.map((item) => (item.id === id ? res.event : item)));
      setEditingEvent(null);
      setSuccessMessage(`Updated event "${res.event.name}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update event.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddSeats = async (id: string) => {
    const rawValue = seatAdditions[id] ?? '';
    const seats = Number(rawValue);
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Seats to add must be a whole number of at least 1.');
      return;
    }

    setError('');
    setSuccessMessage('');
    try {
      const res = await eventsApi.addSeats(id, seats);
      setEvents((prev) => prev.map((item) => (item.id === id ? res.event : item)));
      setSeatAdditions((prev) => ({ ...prev, [id]: '' }));
      setSuccessMessage(`Added ${seats} seat(s) to "${res.event.name}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to add seats.');
    }
  };

  const handleDelete = async (event: EventItem) => {
    setError('');
    setSuccessMessage('');
    try {
      await eventsApi.remove(event.id);
      setEvents((prev) => prev.filter((item) => item.id !== event.id));
      setBookings((prev) => prev.filter((b) => b.eventId !== event.id));
      setSuccessMessage(`Deleted event "${event.name}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete event.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Admin Event Management</h1>
            <p className="mt-1 text-sm text-slate-600">
              Create new events, update details, add seat inventory, and monitor customer bookings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAdminData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        {successMessage && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            {successMessage}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        <CreateEventForm onCreate={handleCreate} isSubmitting={isSubmitting} />

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Manage Upcoming Events</h2>

          {loading ? (
            <p className="text-sm text-slate-500">Loading events...</p>
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No upcoming events found. Create one above.
            </div>
          ) : (
            <div className="space-y-3">
              {events.map((event) => (
                <div
                  key={event.id}
                  data-testid={`admin-event-row-${event.id}`}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-600">
                        {event.eventCode}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {event.category}
                      </span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">{event.name}</h3>
                    <p className="text-sm text-slate-600">
                      {event.venue} · {formatDateTime(event.dateTime)} ·{' '}
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(event.ticketPrice)}
                      </span>{' '}
                      · <span className="font-semibold">{event.seatsAvailable} seats</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <label htmlFor={`add-seats-${event.id}`} className="sr-only">
                        Add seats
                      </label>
                      <input
                        id={`add-seats-${event.id}`}
                        type="number"
                        min={1}
                        step={1}
                        placeholder="+ seats"
                        value={seatAdditions[event.id] ?? ''}
                        onChange={(e) =>
                          setSeatAdditions((prev) => ({ ...prev, [event.id]: e.target.value }))
                        }
                        className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSeats(event.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <Plus className="h-4 w-4" />
                        Add Seats
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditingEvent(event)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(event)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section data-testid="admin-bookings-section" className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Customer Bookings</h2>

          {loading ? (
            <p className="text-sm text-slate-500">Loading bookings...</p>
          ) : bookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No customer bookings yet.
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Event</th>
                      <th className="px-4 py-3">Tickets</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Booked At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bookings.map((booking) => (
                      <tr key={booking.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{booking.user.name}</p>
                          <p className="text-xs text-slate-500">{booking.user.email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{booking.event.name}</p>
                          <p className="font-mono text-xs text-slate-400">
                            {booking.event.eventCode}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{booking.tickets} ticket(s)</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {formatCurrency(booking.totalPrice)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              booking.status === 'CONFIRMED'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {booking.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatDateTime(booking.bookedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>

      {editingEvent && (
        <EditEventModal
          event={editingEvent}
          onClose={() => setEditingEvent(null)}
          onSave={handleUpdate}
          isSubmitting={isSubmitting}
        />
      )}
    </div>
  );
}
