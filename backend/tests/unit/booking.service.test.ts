import { Booking, Event, Prisma } from '@prisma/client';
import { ConflictError, ForbiddenError, NotFoundError } from '../../src/errors/AppError';
import {
  BookTicketsParams,
  BookingWithEvent,
  BookingWithUserAndEvent,
  CancelBookingParams,
  IBookingRepository,
} from '../../src/repositories/booking.repository';
import { IEventRepository } from '../../src/repositories/event.repository';
import { BookingService } from '../../src/services/booking.service';

class InMemoryBookingRepository implements IBookingRepository {
  public bookings: BookingWithEvent[] = [];
  public event: Event;

  constructor(event: Event) {
    this.event = event;
  }

  async bookTicketsAtomically(params: BookTicketsParams): Promise<Booking> {
    if (params.eventId !== this.event.id) {
      throw new NotFoundError('Event not found');
    }
    if (this.event.seatsAvailable < params.tickets) {
      throw new ConflictError('Not enough seats available');
    }
    this.event = {
      ...this.event,
      seatsAvailable: this.event.seatsAvailable - params.tickets,
    };
    const booking: BookingWithEvent = {
      id: `bk-${this.bookings.length + 1}`,
      userId: params.userId,
      eventId: params.eventId,
      tickets: params.tickets,
      totalPrice: new Prisma.Decimal(this.event.ticketPrice).mul(params.tickets),
      bookedAt: new Date(),
      status: 'CONFIRMED',
      event: this.event,
    };
    this.bookings.push(booking);
    return booking;
  }

  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    return this.bookings.filter((b) => b.userId === userId);
  }

  async findAllWithDetails(): Promise<BookingWithUserAndEvent[]> {
    return this.bookings.map((b) => ({
      ...b,
      user: { id: b.userId, name: 'Test User', email: 'user@example.com' },
    }));
  }

  async cancelBookingAtomically(params: CancelBookingParams): Promise<Booking> {
    const idx = this.bookings.findIndex((b) => b.id === params.bookingId);
    if (idx === -1) {
      throw new NotFoundError('Booking not found');
    }
    const current = this.bookings[idx];
    if (current.userId !== params.userId) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }
    if (current.status === 'CANCELLED') {
      throw new ConflictError('Booking is already cancelled');
    }
    const updated: BookingWithEvent = { ...current, status: 'CANCELLED' };
    this.bookings[idx] = updated;
    this.event = {
      ...this.event,
      seatsAvailable: this.event.seatsAvailable + current.tickets,
    };
    return updated;
  }
}

class StubEventRepository implements Pick<IEventRepository, 'findById' | 'incrementSeats'> {
  constructor(private event: Event) {}

  async findById(id: string): Promise<Event | null> {
    return id === this.event.id ? this.event : null;
  }

  async incrementSeats(id: string, seats: number): Promise<Event> {
    if (id !== this.event.id) {
      throw new NotFoundError('Event not found');
    }
    this.event = {
      ...this.event,
      seatsAvailable: this.event.seatsAvailable + seats,
    };
    return this.event;
  }
}

describe('BookingService & EventService.addSeats (unit)', () => {
  const baseEvent: Event = {
    id: 'evt-1',
    eventCode: 'UNIT-01',
    name: 'Unit Concert',
    venue: 'Test Venue',
    category: 'CONCERT',
    dateTime: new Date(Date.now() + 86400000),
    ticketPrice: new Prisma.Decimal(50),
    seatsAvailable: 10,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it('books, lists, cancels, and adds seats cleanly', async () => {
    const bookingRepo = new InMemoryBookingRepository(baseEvent);
    const eventRepo = new StubEventRepository(baseEvent);
    const bookingService = new BookingService(bookingRepo, eventRepo as unknown as IEventRepository);

    const created = await bookingService.bookTickets('user-1', 'evt-1', { tickets: 2 });
    expect(created.totalPrice).toBe(100);
    expect(bookingRepo.event.seatsAvailable).toBe(8);

    const mine = await bookingService.getMyBookings('user-1');
    expect(mine).toHaveLength(1);

    const cancelled = await bookingService.cancelBooking('user-1', created.id);
    expect(cancelled.status).toBe('CANCELLED');
    expect(bookingRepo.event.seatsAvailable).toBe(10);

    const updatedEvent = await bookingService.addSeats('evt-1', { seats: 15 });
    expect(updatedEvent.seatsAvailable).toBe(25);
  });
});
