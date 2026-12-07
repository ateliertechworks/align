import { AppError } from './errors';
import { store } from './store';

export async function rateLimit(key: string, max: number, seconds: number) {
  if ((await store().incr(`rate:${key}`, seconds)) > max) throw new AppError('Too many attempts. Please wait a few minutes and try again.');
}
