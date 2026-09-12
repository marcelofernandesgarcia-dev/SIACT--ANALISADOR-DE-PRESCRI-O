/**
 * Hashing de senha para o login local (12/09/2026, troca da
 * autenticação Manus -- ver CLAUDE.md). Usa `crypto.scryptSync` do
 * Node (built-in, sem adicionar dependência nova como bcrypt/argon2)
 * com salt aleatório por usuário. Formato armazenado: `salt:hash`
 * (ambos hex).
 */

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;

  const hashBuffer = Buffer.from(hash, 'hex');
  const inputBuffer = scryptSync(password, salt, KEY_LENGTH);

  if (hashBuffer.length !== inputBuffer.length) return false;
  return timingSafeEqual(hashBuffer, inputBuffer);
}
