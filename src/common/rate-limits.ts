import { minutes } from '@nestjs/throttler';

// Applied per client IP to every route
export const DEFAULT_RATE_LIMIT = { ttl: minutes(1), limit: 100 };

// For routes where each attempt could be a password guess or a new account
export const AUTH_RATE_LIMIT = { default: { ttl: minutes(1), limit: 5 } };

// Public feedback needs no account, so it is the easiest form to flood
export const FEEDBACK_RATE_LIMIT = {
  default: { ttl: minutes(10), limit: 5 },
};

// A single public page can load many photos
export const PUBLIC_FILE_RATE_LIMIT = {
  default: { ttl: minutes(1), limit: 300 },
};
