import { z } from 'zod';

function positiveWholeNumberSchema(fieldLabel: string) {
  return z
    .number({
      required_error: `${fieldLabel} is required`,
      invalid_type_error: `${fieldLabel} must be a whole number`,
    })
    .int(`${fieldLabel} must be a whole number`)
    .min(1, `${fieldLabel} must be at least 1`);
}

export const bookTicketsSchema = z.object({
  tickets: positiveWholeNumberSchema('Ticket count'),
});

export const addSeatsSchema = z.object({
  seats: positiveWholeNumberSchema('Seat count'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
