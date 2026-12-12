import { Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { EventController } from '../controllers/event.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateQuery } from '../middlewares/validate';
import { PrismaBookingRepository } from '../repositories/booking.repository';
import { PrismaEventRepository } from '../repositories/event.repository';
import { bookTicketsSchema, addSeatsSchema } from '../schemas/booking.schema';
import { createEventSchema, searchEventsQuerySchema, updateEventSchema } from '../schemas/event.schema';
import { BookingService } from '../services/booking.service';
import { EventService } from '../services/event.service';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

const eventRepository = new PrismaEventRepository();
const eventService = new EventService(eventRepository);
const eventController = new EventController(eventService);

const bookingRepository = new PrismaBookingRepository();
const bookingService = new BookingService(bookingRepository, eventRepository);
const bookingController = new BookingController(bookingService);

// All event endpoints require a valid JWT
router.use(authenticate);

router.get('/', asyncHandler(eventController.listUpcoming));
// Keep /search before /:id routes so Express does not treat "search" as an event id
router.get('/search', validateQuery(searchEventsQuerySchema), asyncHandler(eventController.search));
router.post('/', requireAdmin, validateBody(createEventSchema), asyncHandler(eventController.create));
router.put('/:id', requireAdmin, validateBody(updateEventSchema), asyncHandler(eventController.update));
router.delete('/:id', requireAdmin, asyncHandler(eventController.remove));
router.post('/:id/book', validateBody(bookTicketsSchema), asyncHandler(bookingController.book));
router.post('/:id/add-seats', requireAdmin, validateBody(addSeatsSchema), asyncHandler(bookingController.addSeats));

export default router;
