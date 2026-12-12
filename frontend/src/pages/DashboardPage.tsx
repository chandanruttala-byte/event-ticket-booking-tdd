import { useEffect, useState } from 'react';
import { eventsApi } from '../api/endpoints';
import { Navbar } from '../components/Navbar';
import { EventItem } from '../types';

export function DashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    eventsApi
      .listUpcoming()
      .then((res) => setEvents(res.events))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold text-slate-900">Upcoming Events</h1>
        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Loading events...</p>
        ) : (
          <p className="mt-4 text-sm text-slate-600">{events.length} events available</p>
        )}
      </main>
    </div>
  );
}
