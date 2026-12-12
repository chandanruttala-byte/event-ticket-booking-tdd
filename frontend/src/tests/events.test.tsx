import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import App from '../App';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from '../api/client';
import { EventItem } from '../types';

function seedLoggedInUser(role: 'USER' | 'ADMIN' = 'USER') {
  localStorage.setItem(AUTH_TOKEN_KEY, 'test-token');
  localStorage.setItem(
    AUTH_USER_KEY,
    JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role })
  );
}

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const pastIso = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const sampleEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'CON-01',
    name: 'Indie Rock Night',
    venue: 'Grand Arena',
    category: 'CONCERT',
    dateTime: futureIso(5),
    ticketPrice: 50,
    seatsAvailable: 10,
    createdAt: futureIso(-1),
    updatedAt: futureIso(-1),
  },
  {
    id: 'evt-2',
    eventCode: 'CONF-01',
    name: 'Sold Out Tech Conf',
    venue: 'Expo Hall',
    category: 'CONFERENCE',
    dateTime: futureIso(8),
    ticketPrice: 120,
    seatsAvailable: 0,
    createdAt: futureIso(-1),
    updatedAt: futureIso(-1),
  },
  {
    id: 'evt-3',
    eventCode: 'SPT-01',
    name: 'Started Match',
    venue: 'City Stadium',
    category: 'SPORTS',
    dateTime: pastIso(1),
    ticketPrice: 35,
    seatsAvailable: 15,
    createdAt: futureIso(-5),
    updatedAt: futureIso(-5),
  },
];

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Events Dashboard, Search Filters & Booking Flow', () => {
  it('displays event cards and disables Book button for sold-out or already-started events', async () => {
    seedLoggedInUser('USER');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({ events: sampleEvents }));

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Tech Conf')).toBeInTheDocument();
    expect(screen.getByText('Started Match')).toBeInTheDocument();

    const availableCard = screen.getByTestId('event-card-evt-1');
    const soldOutCard = screen.getByTestId('event-card-evt-2');
    const startedCard = screen.getByTestId('event-card-evt-3');

    expect(within(availableCard).getByRole('button', { name: /book/i })).toBeEnabled();
    expect(within(soldOutCard).getByRole('button', { name: /sold out|book/i })).toBeDisabled();
    expect(within(startedCard).getByRole('button', { name: /started|book/i })).toBeDisabled();
  });

  it('searches and filters events using /api/events/search and supports resetting filters', async () => {
    seedLoggedInUser('USER');
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ events: sampleEvents }))
      .mockResolvedValueOnce(jsonResponse({ events: [sampleEvents[0]] }))
      .mockResolvedValueOnce(jsonResponse({ events: sampleEvents }));

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await screen.findByText('Indie Rock Night');

    await user.type(screen.getByLabelText(/event name/i), 'Rock');
    await user.type(screen.getByLabelText(/venue/i), 'Arena');
    await user.selectOptions(screen.getByLabelText(/category/i), 'CONCERT');
    await user.type(screen.getByLabelText(/min price/i), '20');
    await user.type(screen.getByLabelText(/max price/i), '100');
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/events/search?'),
        expect.any(Object)
      );
    });

    const searchUrl = fetchMock.mock.calls[1][0] as string;
    expect(searchUrl).toContain('name=Rock');
    expect(searchUrl).toContain('venue=Arena');
    expect(searchUrl).toContain('category=CONCERT');
    expect(searchUrl).toContain('minPrice=20');
    expect(searchUrl).toContain('maxPrice=100');

    expect(screen.queryByText('Sold Out Tech Conf')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset/i }));
    expect(await screen.findByText('Sold Out Tech Conf')).toBeInTheDocument();
  });

  it('books tickets for an event, updates remaining seats, and shows success feedback', async () => {
    seedLoggedInUser('USER');
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ events: [sampleEvents[0]] }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            booking: {
              id: 'bk-1',
              userId: 'u1',
              eventId: 'evt-1',
              tickets: 2,
              totalPrice: 100,
              bookedAt: futureIso(0),
              status: 'CONFIRMED',
            },
          },
          201
        )
      );

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    const card = await screen.findByTestId('event-card-evt-1');
    await user.click(within(card).getByRole('button', { name: /book/i }));

    const ticketsInput = await screen.findByLabelText(/number of tickets/i);
    await user.clear(ticketsInput);
    await user.type(ticketsInput, '2');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/events/evt-1/book',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ tickets: 2 }),
        })
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/booked 2 ticket/i);
    expect(within(screen.getByTestId('event-card-evt-1')).getByText(/8 seats left/i)).toBeInTheDocument();
  });
});
