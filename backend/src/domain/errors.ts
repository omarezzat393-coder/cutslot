/**
 * Errors the application raises on purpose. Each one knows its HTTP status and error code,
 * so the error handler can turn any of them into the standard error response.
 */
export class AppError extends Error {
  constructor(
    public readonly httpStatus: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(400, 'BAD_REQUEST', message);
  }
}

/** Not logged in, or the token is missing, expired or forged. */
export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication is required.') {
    super(401, 'UNAUTHORIZED', message);
  }
}

/** Logged in, but not allowed to do this. */
export class ForbiddenError extends AppError {
  constructor(message = 'You are not allowed to perform this action.') {
    super(403, 'FORBIDDEN', message);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(404, 'NOT_FOUND', message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, 'CONFLICT', message);
  }
}

export class SlotAlreadyBookedError extends ConflictError {
  constructor() {
    super('The selected slot is no longer available.');
  }
}
