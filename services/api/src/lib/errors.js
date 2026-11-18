export class AppError extends Error {
  status;
  code;
  details;

  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message, details) => new AppError(400, 'BAD_REQUEST', message, details);
export const unauthorised = (message = 'Authentication required') => new AppError(401, 'UNAUTHORISED', message);
export const forbidden = (message = 'You are not authorised to perform this action') => new AppError(403, 'FORBIDDEN', message);
export const notFound = (message = 'Not found') => new AppError(404, 'NOT_FOUND', message);
export const conflict = (message, details) => new AppError(409, 'CONFLICT', message, details);
export const unprocessable = (code, message, details) => new AppError(422, code, message, details);
export const tooManyRequests = (message) => new AppError(429, 'TOO_MANY_REQUESTS', message);
export const serviceUnavailable = (message) => new AppError(503, 'SERVICE_UNAVAILABLE', message);
