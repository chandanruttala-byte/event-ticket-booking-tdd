import { Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { PrismaBookingRepository } from '../repositories/booking.repository';
import { PrismaEventRepository } from '../repositories/event.repository';
import { BookingService } from '../services/booking.service';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

const bookingRepository = new PrismaBookingRepository();
const eventRepository = new PrismaEventRepository();
const bookingService = new BookingService(bookingRepository, eventRepository);
const bookingController = new BookingController(bookingService);

router.use(authenticate);

router.get('/', requireAdmin, asyncHandler(bookingController.listAll));
router.get('/me', asyncHandler(bookingController.myBookings));
router.post('/:id/cancel', asyncHandler(bookingController.cancel));

export default router;
