export class AppError extends Error {
  constructor(message: string, readonly fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'AppError';
  }
}
/** Same answer for "does not exist" and "not yours", so ids cannot be probed. */
export class NotFoundError extends AppError {
  constructor() {
    super('Not found.');
    this.name = 'NotFoundError';
  }
}
export const STALE = 'This section was changed in another tab or window. Reload the page to see the latest version.';
