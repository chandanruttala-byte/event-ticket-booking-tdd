import { Booking, BookingStatus } from '@prisma/client';
import { NotFoundError } from '../errors/AppError';
import {
  BookingWithEvent,
  BookingWithUserAndEvent,
  IBookingRepository,
  SafeBookingUser,
} from '../repositories/booking.repository';
import { IEventRepository } from '../repositories/event.repository';
import { AddSeatsInput, BookTicketsInput } from '../schemas/booking.schema';
import { EventResponse, toEventResponse } from './event.service';

export interface BookingResponse {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
}

export interface BookingWithEventResponse extends BookingResponse {
  event: EventResponse;
}

export interface AdminBookingResponse extends BookingWithEventResponse {
  user: SafeBookingUser;
}

export function toBookingResponse(booking: Booking): BookingResponse {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: Number(booking.totalPrice),
    bookedAt: booking.bookedAt,
    status: booking.status,
  };
}

function toBookingWithEventResponse(booking: BookingWithEvent): BookingWithEventResponse {
  return {
    ...toBookingResponse(booking),
    event: toEventResponse(booking.event),
  };
}

export class BookingService {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly eventRepository: IEventRepository
  ) {}

  async bookTickets(
    userId: string,
    eventId: string,
    input: BookTicketsInput
  ): Promise<BookingResponse> {
    const booking = await this.bookingRepository.bookTicketsAtomically({
      userId,
      eventId,
      tickets: input.tickets,
      now: new Date(),
    });

    return toBookingResponse(booking);
  }

  async getMyBookings(userId: string): Promise<BookingWithEventResponse[]> {
    const bookings = await this.bookingRepository.findByUserId(userId);
    return bookings.map(toBookingWithEventResponse);
  }

  async getAllBookings(): Promise<AdminBookingResponse[]> {
    const bookings: BookingWithUserAndEvent[] = await this.bookingRepository.findAllWithDetails();
    return bookings.map((booking) => ({
      ...toBookingWithEventResponse(booking),
      user: booking.user,
    }));
  }

  async cancelBooking(userId: string, bookingId: string): Promise<BookingResponse> {
    const cancelled = await this.bookingRepository.cancelBookingAtomically({
      bookingId,
      userId,
      now: new Date(),
    });

    return toBookingResponse(cancelled);
  }

  async addSeats(eventId: string, input: AddSeatsInput): Promise<EventResponse> {
    const existing = await this.eventRepository.findById(eventId);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const updated = await this.eventRepository.incrementSeats(eventId, input.seats);
    return toEventResponse(updated);
  }
}
