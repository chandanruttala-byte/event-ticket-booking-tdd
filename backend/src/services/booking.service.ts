import { Booking, BookingStatus } from '@prisma/client';
import { BookingWithEvent, IBookingRepository } from '../repositories/booking.repository';
import { BookTicketsInput } from '../schemas/booking.schema';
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
  constructor(private readonly bookingRepository: IBookingRepository) {}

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

  async cancelBooking(userId: string, bookingId: string): Promise<BookingResponse> {
    const cancelled = await this.bookingRepository.cancelBookingAtomically({
      bookingId,
      userId,
      now: new Date(),
    });

    return toBookingResponse(cancelled);
  }
}
