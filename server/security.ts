import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    void handler(req, res, next).catch(next);
  };
}

export function parseBody<T>(schema: { parse: (value: unknown) => T }, value: unknown): T {
  try {
    return schema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      const issue = error.issues[0];
      const detail = issue?.path.length
        ? `${issue.path.join('.')}: ${issue.message}`
        : issue?.message;
      throw new HttpError(400, detail || 'The submitted information is invalid.', 'INVALID_INPUT');
    }
    throw error;
  }
}

export function routeParam(value: string | string[] | undefined, name = 'id'): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new HttpError(400, `The ${name} parameter is invalid.`, 'INVALID_PARAMETER');
  }
  return value;
}

export function notFound(_req: Request, _res: Response, next: NextFunction): void {
  next(new HttpError(404, 'The requested resource was not found.', 'NOT_FOUND'));
}
