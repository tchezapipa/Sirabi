import crypto from 'crypto';
import { config } from './config';

/**
 * Pseudonimização para registos de auditoria do gateway: nunca registamos
 * IP, telefone, referência ou dados pessoais em texto simples.
 */
export function hashForAudit(value: string): string {
  if (!value) return '';
  return crypto.createHmac('sha256', config.formTokenSecret).update(value).digest('hex').slice(0, 20);
}

export function logAudit(event: string, data: Record<string, unknown> = {}): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    service: 'sirabi-public-gateway',
    audit: true,
    event,
    ...data,
  });
  process.stdout.write(`${line}\n`);
}
