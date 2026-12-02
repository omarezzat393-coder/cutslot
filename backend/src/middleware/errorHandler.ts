import { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, NotFoundError, ValidationError } from '../domain/errors';

/** Every error leaves the API in the same shape, as documented in Milestone 1. */
function toResponseBody(error: AppError) {
  return { status: 'error', error: error.code, message: error.message };
}

export const notFoundHandler: RequestHandler = (req) => {
  throw new NotFoundError(`No endpoint for ${req.method} ${req.path}.`);
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.httpStatus).json(toResponseBody(error));
    return;
  }
  // Body that is not valid JSON (raised by express.json()).
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json(toResponseBody(new ValidationError('The request body is not valid JSON.')));
    return;
  }
  // Anything unexpected: log the details for us, but do not leak them to the client.
  console.error('Unexpected error:', error);
  res.status(500).json({ status: 'error', error: 'INTERNAL_ERROR', message: 'Something went wrong.' });
};
