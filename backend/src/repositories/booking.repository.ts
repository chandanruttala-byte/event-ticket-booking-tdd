import { Booking, Event, Prisma } from '@prisma/client';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/AppError';
import prisma from '../lib/prisma';

export type BookingWithEvent = Booking & { event: Event };

export interface SafeBookingUser {
  id: string;
  name: string;
  email: string;
}

export type BookingWithUserAndEvent = BookingWithEvent & { user: SafeBookingUser };

export interface BookTicketsParams {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export interface CancelBookingParams {
  bookingId: string;
  userId: string;
  now: Date;
}

export interface IBookingRepository {
  bookTicketsAtomically(params: BookTicketsParams): Promise<Booking>;
  findByUserId(userId: string): Promise<BookingWithEvent[]>;
  findAllWithDetails(): Promise<BookingWithUserAndEvent[]>;
  cancelBookingAtomically(params: CancelBookingParams): Promise<Booking>;
}

export class PrismaBookingRepository implements IBookingRepository {
  async bookTicketsAtomically(params: BookTicketsParams): Promise<Booking> {
    const { userId, eventId, tickets, now } = params;

    return prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (event.dateTime <= now) {
        throw new BadRequestError('Cannot book tickets for a past event');
      }

      // Conditional update acquires a row-level lock in PostgreSQL, preventing concurrent overselling
      const seatUpdate = await tx.event.updateMany({
        where: {
          id: eventId,
          seatsAvailable: { gte: tickets },
          dateTime: { gt: now },
        },
        data: {
          seatsAvailable: { decrement: tickets },
        },
      });

      if (seatUpdate.count === 0) {
        throw new ConflictError('Not enough seats available');
      }

      // Re-read the locked row so ticketPrice reflects the exact committed value at booking time
      const lockedEvent = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
      const totalPrice = new Prisma.Decimal(lockedEvent.ticketPrice).mul(tickets);

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: 'CONFIRMED',
        },
      });
    });
  }

  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async findAllWithDetails(): Promise<BookingWithUserAndEvent[]> {
    return prisma.booking.findMany({
      include: {
        event: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async cancelBookingAtomically(params: CancelBookingParams): Promise<Booking> {
    const { bookingId, userId, now } = params;

    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }

      if (booking.event.dateTime <= now) {
        throw new BadRequestError('Cannot cancel a booking after the event has started');
      }

      // Conditional status flip prevents double-cancellation and double seat restoration under concurrency
      const cancelUpdate = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: 'CONFIRMED',
        },
        data: {
          status: 'CANCELLED',
        },
      });

      if (cancelUpdate.count === 0) {
        throw new ConflictError('Booking is already cancelled');
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: {
          seatsAvailable: { increment: booking.tickets },
        },
      });

      return tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
    });
  }
}
