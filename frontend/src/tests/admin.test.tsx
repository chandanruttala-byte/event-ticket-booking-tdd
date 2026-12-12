import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import App from '../App';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from '../api/client';
import { AdminBookingItem, EventItem } from '../types';

function seedUser(role: 'USER' | 'ADMIN') {
  localStorage.setItem(AUTH_TOKEN_KEY, 'test-token');
  localStorage.setItem(
    AUTH_USER_KEY,
    JSON.stringify({ id: 'u1', name: 'Sam', email: 'sam@example.com', role })
  );
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const sampleEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'EVT-101',
  name: 'Summer Jazz',
  venue: 'City Hall',
  category: 'CONCERT',
  dateTime: futureIso(10),
  ticketPrice: 60,
  seatsAvailable: 100,
  createdAt: futureIso(-1),
  updatedAt: futureIso(-1),
};

const sampleAdminBooking: AdminBookingItem = {
  id: 'bk-101',
  userId: 'u2',
  eventId: 'evt-1',
  tickets: 2,
  totalPrice: 120,
  bookedAt: futureIso(-1),
  status: 'CONFIRMED',
  event: sampleEvent,
  user: {
    id: 'u2',
    name: 'Alice',
    email: 'alice@example.com',
  },
};

describe('Admin Panel & Role Access Control', () => {
  it('hides Admin Panel link and redirects normal USER away from /admin', async () => {
    seedUser('USER');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({ events: [] }));

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin/i })).toBeNull();
  });

  it('allows ADMIN to view customer bookings and create, update, add seats, and delete events', async () => {
    seedUser('ADMIN');
    const user = userEvent.setup();

    const createdEvent: EventItem = {
      ...sampleEvent,
      id: 'evt-2',
      eventCode: 'CONF-202',
      name: 'Cloud Summit',
      venue: 'Tech Hub',
      category: 'CONFERENCE',
      ticketPrice: 150,
      seatsAvailable: 200,
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/events' && method === 'GET') {
        return jsonResponse({ events: [sampleEvent] });
      }
      if (url === '/api/bookings' && method === 'GET') {
        return jsonResponse({ bookings: [sampleAdminBooking] });
      }
      if (url === '/api/events' && method === 'POST') {
        return jsonResponse({ event: createdEvent }, 201);
      }
      if (url === '/api/events/evt-1' && method === 'PUT') {
        return jsonResponse({
          event: { ...sampleEvent, name: 'Summer Jazz Deluxe', ticketPrice: 75 },
        });
      }
      if (url === '/api/events/evt-1/add-seats' && method === 'POST') {
        return jsonResponse({
          event: {
            ...sampleEvent,
            name: 'Summer Jazz Deluxe',
            ticketPrice: 75,
            seatsAvailable: 150,
          },
        });
      }
      if (url === '/api/events/evt-2' && method === 'DELETE') {
        return jsonResponse({ message: 'Event deleted successfully' });
      }

      return jsonResponse({ error: 'Not found' }, 404);
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: /admin event management/i })).toBeInTheDocument();
    expect(
      within(screen.getByTestId('admin-event-row-evt-1')).getByText('Summer Jazz')
    ).toBeInTheDocument();

    // Verify customer booking is visible in Admin Panel
    const bookingsSection = screen.getByTestId('admin-bookings-section');
    expect(within(bookingsSection).getByText('Alice')).toBeInTheDocument();
    expect(within(bookingsSection).getByText('alice@example.com')).toBeInTheDocument();
    expect(within(bookingsSection).getByText(/2 ticket\(s\)/i)).toBeInTheDocument();
    expect(within(bookingsSection).getByText('CONFIRMED')).toBeInTheDocument();

    // 1. Create Event
    await user.type(screen.getByLabelText(/event code/i), 'CONF-202');
    await user.type(screen.getByLabelText(/event name/i), 'Cloud Summit');
    await user.type(screen.getByLabelText(/venue/i), 'Tech Hub');
    await user.selectOptions(screen.getByLabelText(/category/i), 'CONFERENCE');
    await user.type(screen.getByLabelText(/date & time/i), '2026-12-28T18:00');
    await user.type(screen.getByLabelText(/ticket price/i), '150');
    await user.type(screen.getByLabelText(/initial seats/i), '200');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events',
        expect.objectContaining({ method: 'POST' })
      );
    });
    expect(await screen.findByText('Cloud Summit')).toBeInTheDocument();

    // 2. Edit Event evt-1
    const row1 = screen.getByTestId('admin-event-row-evt-1');
    await user.click(within(row1).getByRole('button', { name: /edit/i }));

    const editNameInput = screen.getByLabelText(/edit event name/i);
    await user.clear(editNameInput);
    await user.type(editNameInput, 'Summer Jazz Deluxe');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events/evt-1',
        expect.objectContaining({ method: 'PUT' })
      );
    });
    expect(await screen.findByText('Summer Jazz Deluxe')).toBeInTheDocument();

    // 3. Add Seats to evt-1
    const updatedRow1 = screen.getByTestId('admin-event-row-evt-1');
    const seatsInput = within(updatedRow1).getByLabelText(/add seats/i);
    await user.type(seatsInput, '50');
    await user.click(within(updatedRow1).getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events/evt-1/add-seats',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ seats: 50 }),
        })
      );
    });
    expect(
      await within(screen.getByTestId('admin-event-row-evt-1')).findByText(/150 seats/i)
    ).toBeInTheDocument();

    // 4. Delete evt-2
    const row2 = screen.getByTestId('admin-event-row-evt-2');
    await user.click(within(row2).getByRole('button', { name: /delete/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events/evt-2',
        expect.objectContaining({ method: 'DELETE' })
      );
    });
    expect(screen.queryByText('Cloud Summit')).not.toBeInTheDocument();
  });
});
