import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { eventsApi } from '../api/endpoints';
import { BookTicketModal } from '../components/BookTicketModal';
import { EventCard } from '../components/EventCard';
import { EventFilters } from '../components/EventFilters';
import { Navbar } from '../components/Navbar';
import { EventItem, SearchEventsFilters } from '../types';

const EMPTY_FILTERS: SearchEventsFilters = {
  name: '',
  venue: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  minPrice: '',
  maxPrice: '',
};

export function DashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<SearchEventsFilters>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const loadUpcoming = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await eventsApi.listUpcoming();
      setEvents(res.events ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load upcoming events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const handleSearch = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await eventsApi.search(filters);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to search events.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    void loadUpcoming();
  };

  const handleBooked = (bookedEvent: EventItem, ticketsBooked: number) => {
    setEvents((prev) =>
      prev.map((item) =>
        item.id === bookedEvent.id
          ? { ...item, seatsAvailable: item.seatsAvailable - ticketsBooked }
          : item
      )
    );
    setSelectedEvent(null);
    setSuccessMessage(`Successfully booked ${ticketsBooked} ticket(s) for ${bookedEvent.name}.`);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Upcoming Events</h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse live concerts, conferences, sports, and theatre shows.
          </p>
        </div>

        <EventFilters
          filters={filters}
          onChange={setFilters}
          onSearch={handleSearch}
          onReset={handleReset}
          isLoading={loading}
        />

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

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-base font-medium text-slate-700">No upcoming events found</p>
            <p className="mt-1 text-sm text-slate-500">
              Try adjusting your search filters or check back later.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBookClick={setSelectedEvent} />
            ))}
          </div>
        )}
      </main>

      {selectedEvent && (
        <BookTicketModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={handleBooked}
        />
      )}
    </div>
  );
}
