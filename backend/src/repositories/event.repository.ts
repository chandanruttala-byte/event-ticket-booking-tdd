import { Event, EventCategory } from '@prisma/client';
import prisma from '../lib/prisma';

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface IEventRepository {
  findByEventCodeInsensitive(eventCode: string): Promise<Event | null>;
  create(data: CreateEventData): Promise<Event>;
  findUpcoming(now: Date): Promise<Event[]>;
}

export class PrismaEventRepository implements IEventRepository {
  async findByEventCodeInsensitive(eventCode: string): Promise<Event | null> {
    return prisma.event.findFirst({
      where: {
        eventCode: {
          equals: eventCode,
          mode: 'insensitive',
        },
      },
    });
  }

  async create(data: CreateEventData): Promise<Event> {
    return prisma.event.create({ data });
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    return prisma.event.findMany({
      where: {
        dateTime: { gt: now },
      },
      orderBy: { dateTime: 'asc' },
    });
  }
}
