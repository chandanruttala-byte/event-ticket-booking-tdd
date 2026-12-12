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

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export type UpdateEventInput = z.infer<typeof updateEventSchema>;

function optionalTrimmedString() {
  return z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined));
}

function optionalNonNegativeNumber(fieldLabel: string) {
  return z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : Number(val)),
    z
      .number({ invalid_type_error: `${fieldLabel} must be a valid number` })
      .min(0, `${fieldLabel} cannot be negative`)
      .optional()
  );
}

function optionalSearchDate(fieldLabel: string, endOfDayIfDateOnly = false) {
  return z
    .string()
    .trim()
    .optional()
    .transform((val, ctx) => {
      if (!val) {
        return undefined;
      }

      if (Number.isNaN(Date.parse(val))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Valid ${fieldLabel} date is required`,
        });
        return z.NEVER;
      }

      // Treat date-only end bounds (YYYY-MM-DD from date inputs) as inclusive through end of day
      if (endOfDayIfDateOnly && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
        return new Date(`${val}T23:59:59.999Z`);
      }

      return new Date(val);
    });
}

export const searchEventsQuerySchema = z
  .object({
    name: optionalTrimmedString(),
    venue: optionalTrimmedString(),
    category: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z
        .enum(EVENT_CATEGORIES, {
          errorMap: () => ({ message: 'Category must be CONCERT, CONFERENCE, SPORTS, or THEATRE' }),
        })
        .optional()
    ),
    dateFrom: optionalSearchDate('dateFrom'),
    dateTo: optionalSearchDate('dateTo', true),
    minPrice: optionalNonNegativeNumber('minPrice'),
    maxPrice: optionalNonNegativeNumber('maxPrice'),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    { message: 'minPrice cannot be greater than maxPrice' }
  )
  .refine(
    (data) =>
      data.dateFrom === undefined ||
      data.dateTo === undefined ||
      data.dateFrom <= data.dateTo,
    { message: 'dateFrom cannot be after dateTo' }
  );

export type SearchEventsInput = z.infer<typeof searchEventsQuerySchema>;
