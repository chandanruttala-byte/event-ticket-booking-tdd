import { Event, EventCategory } from '@prisma/client';
import { ConflictError } from '../errors/AppError';
import { IEventRepository } from '../repositories/event.repository';
import { CreateEventInput, SearchEventsInput } from '../schemas/event.schema';

export interface EventResponse {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export function toEventResponse(event: Event): EventResponse {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: Number(event.ticketPrice),
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(input: CreateEventInput): Promise<EventResponse> {
    const trimmedCode = input.eventCode.trim();
    const existing = await this.eventRepository.findByEventCodeInsensitive(trimmedCode);

    if (existing) {
      throw new ConflictError(`Event code "${trimmedCode}" already exists`);
    }

    const created = await this.eventRepository.create({
      eventCode: trimmedCode,
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category,
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      seatsAvailable: input.seatsAvailable,
    });

    return toEventResponse(created);
  }

  async listUpcomingEvents(): Promise<EventResponse[]> {
    const events = await this.eventRepository.findUpcoming(new Date());
    return events.map(toEventResponse);
  }

  async searchEvents(filters: SearchEventsInput): Promise<EventResponse[]> {
    const events = await this.eventRepository.searchUpcoming(filters, new Date());
    return events.map(toEventResponse);
  }
}
