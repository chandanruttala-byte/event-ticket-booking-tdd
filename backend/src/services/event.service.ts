import { Event, EventCategory } from '@prisma/client';
import { ConflictError, NotFoundError } from '../errors/AppError';
import { IEventRepository, UpdateEventData } from '../repositories/event.repository';
import { CreateEventInput, SearchEventsInput, UpdateEventInput } from '../schemas/event.schema';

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

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventResponse> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const updateData: UpdateEventData = {
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.dateTime !== undefined ? { dateTime: input.dateTime } : {}),
      ...(input.ticketPrice !== undefined ? { ticketPrice: input.ticketPrice } : {}),
      ...(input.seatsAvailable !== undefined ? { seatsAvailable: input.seatsAvailable } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.venue !== undefined ? { venue: input.venue.trim() } : {}),
    };

    if (input.eventCode !== undefined) {
      const trimmedCode = input.eventCode.trim();
      const codeOwner = await this.eventRepository.findByEventCodeInsensitive(trimmedCode);

      // Allow keeping the event's own code, reject if owned by a different event
      if (codeOwner && codeOwner.id !== id) {
        throw new ConflictError(`Event code "${trimmedCode}" already exists`);
      }

      updateData.eventCode = trimmedCode;
    }

    const updated = await this.eventRepository.update(id, updateData);
    return toEventResponse(updated);
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    await this.eventRepository.delete(id);
  }
}
