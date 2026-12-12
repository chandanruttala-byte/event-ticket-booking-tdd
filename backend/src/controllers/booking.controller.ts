import { Request, Response } from 'express';
import { BookTicketsInput } from '../schemas/booking.schema';
import { BookingService } from '../services/booking.service';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response): Promise<void> => {
    const booking = await this.bookingService.bookTickets(
      req.user!.userId,
      req.params.id,
      req.body as BookTicketsInput
    );
    res.status(201).json({ booking });
  };
}
