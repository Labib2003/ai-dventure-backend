/**
 * A typed application error carrying an HTTP status code.
 *
 * Throw this anywhere in a service/controller and it flows unchanged through
 * the existing `errorHandler.js` (`err.status || 500`) — no changes to that
 * middleware are needed.
 */
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}
