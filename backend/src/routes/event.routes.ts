import { Router } from 'express';
import { EventController } from '../controllers/event.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateQuery } from '../middlewares/validate';
import { PrismaEventRepository } from '../repositories/event.repository';
import { createEventSchema, searchEventsQuerySchema } from '../schemas/event.schema';
import { EventService } from '../services/event.service';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

const eventRepository = new PrismaEventRepository();
const eventService = new EventService(eventRepository);
const eventController = new EventController(eventService);

// All event endpoints require a valid JWT
router.use(authenticate);

router.get('/', asyncHandler(eventController.listUpcoming));
// Keep /search before /:id routes so Express does not treat "search" as an event id
router.get('/search', validateQuery(searchEventsQuerySchema), asyncHandler(eventController.search));
router.post('/', requireAdmin, validateBody(createEventSchema), asyncHandler(eventController.create));

export default router;
