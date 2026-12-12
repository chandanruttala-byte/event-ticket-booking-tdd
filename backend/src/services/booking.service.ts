import { Booking, BookingStatus } from '@prisma/client';
import { IBookingRepository } from '../repositories/booking.repository';
import { BookTicketsInput } from '../schemas/booking.schema';

export interface BookingResponse {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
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
}
