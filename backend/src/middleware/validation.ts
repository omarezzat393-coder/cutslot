import { z, ZodType } from 'zod';
import { ValidationError } from '../domain/errors';

/**
 * Request shapes are declared as schemas (declarative): we state what a valid request
 * looks like and zod does the checking.
 */
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const createBookingSchema = z.object({
  serviceId: z.number().int().positive(),
  slotId: z.number().int().positive(),
});

export const setServiceActiveSchema = z.object({
  active: z.boolean(),
});

const idSchema = z.coerce.number().int().positive();

/** Returns the validated value or throws a 400 ValidationError that names the bad fields. */
export function parse<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'value'}: ${issue.message}`)
      .join('; ');
    throw new ValidationError(`Invalid request - ${details}`);
  }
  return result.data;
}

export function parseId(raw: unknown): number {
  return parse(idSchema, raw);
}
