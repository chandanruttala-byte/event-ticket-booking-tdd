import { Request, Response } from 'express';
import { AddSeatsInput, BookTicketsInput } from '../schemas/booking.schema';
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

  myBookings = async (req: Request, res: Response): Promise<void> => {
    const bookings = await this.bookingService.getMyBookings(req.user!.userId);
    res.status(200).json({ bookings });
  };

  listAll = async (_req: Request, res: Response): Promise<void> => {
    const bookings = await this.bookingService.getAllBookings();
    res.status(200).json({ bookings });
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const booking = await this.bookingService.cancelBooking(
      req.user!.userId,
      req.params.id
    );
    res.status(200).json({ booking });
  };

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const event = await this.bookingService.addSeats(
      req.params.id,
      req.body as AddSeatsInput
    );
    res.status(200).json({ event });
  };
}
