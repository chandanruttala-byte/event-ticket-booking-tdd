import { NextFunction, Request, Response } from 'express';
import { ZodTypeAny } from 'zod';

function createValidator(target: 'body' | 'query', schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const rawInput = target === 'body' ? req.body : req.query;
    const result = schema.safeParse(rawInput);

    if (!result.success) {
      next(result.error);
      return;
    }

    if (target === 'body') {
      req.body = result.data;
    } else {
      req.validatedQuery = result.data;
    }
    next();
  };
}

export const validateBody = (schema: ZodTypeAny) => createValidator('body', schema);
export const validateQuery = (schema: ZodTypeAny) => createValidator('query', schema);
