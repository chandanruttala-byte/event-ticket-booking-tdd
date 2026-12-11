import { z } from 'zod';

export const EVENT_CATEGORIES = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'] as const;

export const eventDateTimeSchema = z
  .string({ required_error: 'Event date and time is required' })
  .trim()
  .min(1, 'Event date and time is required')
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Valid event dateTime is required')
  .transform((val) => new Date(val));

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required'),
  name: z.string().trim().min(1, 'Event name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z.enum(EVENT_CATEGORIES, {
    errorMap: () => ({ message: 'Category must be CONCERT, CONFERENCE, SPORTS, or THEATRE' }),
  }),
  dateTime: eventDateTimeSchema,
  ticketPrice: z
    .number({ invalid_type_error: 'Ticket price must be a number' })
    .nonnegative('Ticket price cannot be negative'),
  seatsAvailable: z
    .number({ invalid_type_error: 'Seats available must be a number' })
    .int('Seats available must be a whole number')
    .min(0, 'Seats available cannot be negative'),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
