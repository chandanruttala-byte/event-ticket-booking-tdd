import { Request, Response } from 'express';
import { CreateEventInput, SearchEventsInput, UpdateEventInput } from '../schemas/event.schema';
import { EventService } from '../services/event.service';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const event = await this.eventService.createEvent(req.body as CreateEventInput);
    res.status(201).json({ event });
  };

  listUpcoming = async (_req: Request, res: Response): Promise<void> => {
    const events = await this.eventService.listUpcomingEvents();
    res.status(200).json({ events });
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const filters = (req.validatedQuery ?? {}) as SearchEventsInput;
    const events = await this.eventService.searchEvents(filters);
    res.status(200).json({ events });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const event = await this.eventService.updateEvent(
      req.params.id,
      req.body as UpdateEventInput
    );
    res.status(200).json({ event });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.eventService.deleteEvent(req.params.id);
    res.status(200).json({ message: 'Event deleted successfully' });
  };
}
