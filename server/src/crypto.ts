import crypto from 'crypto';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a secure random room code (e.g. "VV8K4M").
 */
export function generateRoomCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return out;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export function generateToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

/**
 * Unbiased CSPRNG integer in [0, max).
 */
export function secureRandomInt(max: number): number {
  return crypto.randomInt(0, max);
}

/**
 * Fisher-Yates shuffle using Node's CSPRNG.
 */
export function secureShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function rollSecureDie(): 1 | 2 | 3 | 4 | 5 | 6 {
  return (crypto.randomInt(1, 7)) as 1 | 2 | 3 | 4 | 5 | 6;
}
