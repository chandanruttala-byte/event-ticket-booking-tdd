import { Event, EventCategory, Prisma } from '@prisma/client';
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

export interface SearchEventsFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: Date;
  dateTo?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export interface IEventRepository {
  findByEventCodeInsensitive(eventCode: string): Promise<Event | null>;
  create(data: CreateEventData): Promise<Event>;
  findUpcoming(now: Date): Promise<Event[]>;
  searchUpcoming(filters: SearchEventsFilters, now: Date): Promise<Event[]>;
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

  async searchUpcoming(filters: SearchEventsFilters, now: Date): Promise<Event[]> {
    const dateTimeFilter: Prisma.DateTimeFilter = { gt: now };
    if (filters.dateFrom) {
      dateTimeFilter.gte = filters.dateFrom;
    }
    if (filters.dateTo) {
      dateTimeFilter.lte = filters.dateTo;
    }

    const priceFilter: Prisma.DecimalFilter = {};
    if (filters.minPrice !== undefined) {
      priceFilter.gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined) {
      priceFilter.lte = filters.maxPrice;
    }

    const where: Prisma.EventWhereInput = {
      dateTime: dateTimeFilter,
      ...(filters.name ? { name: { contains: filters.name, mode: 'insensitive' } } : {}),
      ...(filters.venue ? { venue: { contains: filters.venue, mode: 'insensitive' } } : {}),
      ...(filters.category ? { category: filters.category } : {}),
      ...(Object.keys(priceFilter).length > 0 ? { ticketPrice: priceFilter } : {}),
    };

    return prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' },
    });
  }
}
