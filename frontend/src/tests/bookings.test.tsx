import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import App from '../App';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from '../api/client';
import { BookingItem } from '../types';

function seedLoggedInUser() {
  localStorage.setItem(AUTH_TOKEN_KEY, 'test-token');
  localStorage.setItem(
    AUTH_USER_KEY,
    JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' })
  );
}

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const pastIso = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const sampleBookings: BookingItem[] = [
  {
    id: 'bk-1',
    userId: 'u1',
    eventId: 'evt-1',
    tickets: 2,
    totalPrice: 100,
    bookedAt: pastIso(1),
    status: 'CONFIRMED',
    event: {
      id: 'evt-1',
      eventCode: 'CON-01',
      name: 'Upcoming Concert',
      venue: 'City Arena',
      category: 'CONCERT',
      dateTime: futureIso(4),
      ticketPrice: 50,
      seatsAvailable: 20,
      createdAt: pastIso(2),
      updatedAt: pastIso(2),
    },
  },
  {
    id: 'bk-2',
    userId: 'u1',
    eventId: 'evt-2',
    tickets: 1,
    totalPrice: 80,
    bookedAt: pastIso(2),
    status: 'CANCELLED',
    event: {
      id: 'evt-2',
      eventCode: 'THE-01',
      name: 'Cancelled Play',
      venue: 'Grand Theatre',
      category: 'THEATRE',
      dateTime: futureIso(6),
      ticketPrice: 80,
      seatsAvailable: 15,
      createdAt: pastIso(3),
      updatedAt: pastIso(2),
    },
  },
  {
    id: 'bk-3',
    userId: 'u1',
    eventId: 'evt-3',
    tickets: 3,
    totalPrice: 120,
    bookedAt: pastIso(5),
    status: 'CONFIRMED',
    event: {
      id: 'evt-3',
      eventCode: 'SPT-01',
      name: 'Past Match',
      venue: 'National Stadium',
      category: 'SPORTS',
      dateTime: pastIso(1),
      ticketPrice: 40,
      seatsAvailable: 50,
      createdAt: pastIso(10),
      updatedAt: pastIso(5),
    },
  },
];

describe('My Bookings Page & Cancellation', () => {
  it('shows Cancel button only on confirmed bookings for upcoming events', async () => {
    seedLoggedInUser();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({ bookings: sampleBookings }));

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText('Upcoming Concert')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Play')).toBeInTheDocument();
    expect(screen.getByText('Past Match')).toBeInTheDocument();

    const cancellableCard = screen.getByTestId('booking-card-bk-1');
    const alreadyCancelledCard = screen.getByTestId('booking-card-bk-2');
    const pastEventCard = screen.getByTestId('booking-card-bk-3');

    expect(within(cancellableCard).getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    expect(within(alreadyCancelledCard).queryByRole('button', { name: /cancel/i })).toBeNull();
    expect(within(pastEventCard).queryByRole('button', { name: /cancel/i })).toBeNull();
  });

  it('cancels a booking, updates status to CANCELLED, and displays success feedback', async () => {
    seedLoggedInUser();
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ bookings: [sampleBookings[0]] }))
      .mockResolvedValueOnce(
        jsonResponse({
          booking: { ...sampleBookings[0], status: 'CANCELLED' },
        })
      );

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );

    const card = await screen.findByTestId('booking-card-bk-1');
    await user.click(within(card).getByRole('button', { name: /cancel/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/bookings/bk-1/cancel',
        expect.objectContaining({ method: 'POST' })
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/cancelled/i);
    expect(within(screen.getByTestId('booking-card-bk-1')).getByText('CANCELLED')).toBeInTheDocument();
    expect(within(screen.getByTestId('booking-card-bk-1')).queryByRole('button', { name: /cancel/i })).toBeNull();
  });
});
