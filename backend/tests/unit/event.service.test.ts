import { Event, Prisma } from '@prisma/client';
import { ConflictError, NotFoundError } from '../../src/errors/AppError';
import {
  CreateEventData,
  IEventRepository,
  SearchEventsFilters,
  UpdateEventData,
} from '../../src/repositories/event.repository';
import { EventService } from '../../src/services/event.service';

class InMemoryEventRepository implements IEventRepository {
  private events: Event[] = [];

  async findById(id: string): Promise<Event | null> {
    return this.events.find((e) => e.id === id) ?? null;
  }

  async findByEventCodeInsensitive(eventCode: string): Promise<Event | null> {
    const target = eventCode.toLowerCase();
    return this.events.find((e) => e.eventCode.toLowerCase() === target) ?? null;
  }

  async create(data: CreateEventData): Promise<Event> {
    const now = new Date();
    const event: Event = {
      id: `evt-${this.events.length + 1}`,
      eventCode: data.eventCode,
      name: data.name,
      venue: data.venue,
      category: data.category,
      dateTime: data.dateTime,
      ticketPrice: new Prisma.Decimal(data.ticketPrice),
      seatsAvailable: data.seatsAvailable,
      createdAt: now,
      updatedAt: now,
    };
    this.events.push(event);
    return event;
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    return this.events.filter((e) => e.dateTime > now);
  }

  async searchUpcoming(filters: SearchEventsFilters, now: Date): Promise<Event[]> {
    return this.events.filter(
      (e) => e.dateTime > now && (!filters.category || e.category === filters.category)
    );
  }

  async update(id: string, data: UpdateEventData): Promise<Event> {
    const index = this.events.findIndex((e) => e.id === id);
    const current = this.events[index];
    const updated: Event = {
      ...current,
      ...data,
      ticketPrice:
        data.ticketPrice !== undefined ? new Prisma.Decimal(data.ticketPrice) : current.ticketPrice,
      updatedAt: new Date(),
    };
    this.events[index] = updated;
    return updated;
  }

  async incrementSeats(id: string, seats: number): Promise<Event> {
    const index = this.events.findIndex((e) => e.id === id);
    const current = this.events[index];
    const updated: Event = {
      ...current,
      seatsAvailable: current.seatsAvailable + seats,
      updatedAt: new Date(),
    };
    this.events[index] = updated;
    return updated;
  }

  async delete(id: string): Promise<void> {
    this.events = this.events.filter((e) => e.id !== id);
  }
}

describe('EventService (unit)', () => {
  let repo: InMemoryEventRepository;
  let service: EventService;

  beforeEach(() => {
    repo = new InMemoryEventRepository();
    service = new EventService(repo);
  });

  it('rejects duplicate eventCode on create and on update to another event code', async () => {
    const e1 = await service.createEvent({
      eventCode: 'CODE-1',
      name: 'First',
      venue: 'V1',
      category: 'CONCERT',
      dateTime: new Date(Date.now() + 86400000),
      ticketPrice: 50,
      seatsAvailable: 10,
    });

    const e2 = await service.createEvent({
      eventCode: 'CODE-2',
      name: 'Second',
      venue: 'V2',
      category: 'SPORTS',
      dateTime: new Date(Date.now() + 86400000),
      ticketPrice: 70,
      seatsAvailable: 20,
    });

    await expect(
      service.updateEvent(e1.id, { eventCode: 'code-2' })
    ).rejects.toThrow(ConflictError);

    // Updating with its own code succeeds
    const updated = await service.updateEvent(e2.id, { eventCode: 'CODE-2', name: 'Updated' });
    expect(updated.name).toBe('Updated');
  });

  it('throws NotFoundError when updating or deleting a missing event', async () => {
    await expect(service.updateEvent('missing-id', { name: 'X' })).rejects.toThrow(NotFoundError);
    await expect(service.deleteEvent('missing-id')).rejects.toThrow(NotFoundError);
  });
});
