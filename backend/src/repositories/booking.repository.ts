import { Booking, Prisma } from '@prisma/client';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import prisma from '../lib/prisma';

export interface BookTicketsParams {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export interface IBookingRepository {
  bookTicketsAtomically(params: BookTicketsParams): Promise<Booking>;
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
}
