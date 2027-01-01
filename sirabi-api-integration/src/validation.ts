import { z } from 'zod';

const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const REFERENCE_RE = /^SIR-[A-Fa-f0-9]{16}$/;
const PHONE_DIGITS_RE = /^(\+244)?\d{9}$/;

function isValidDateOnly(value: string): boolean {
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return false;
  return d.toISOString().slice(0, 10) === value;
}

const phoneSchema = z
  .string()
  .trim()
  .min(9, 'Indique um número de telefone válido (9 dígitos ou +244 seguido de 9 dígitos).')
  .max(30, 'Número de telefone demasiado longo.')
  .refine((v) => PHONE_DIGITS_RE.test(v.replace(/[\s\-()]/g, '')), {
    message: 'Contacto telefónico inválido. Use 9 dígitos (ex.: 923456789) ou +244923456789.',
  });

const optionalGeoId = z
  .union([z.string().regex(ID_RE, 'Identificador geográfico inválido.'), z.literal(''), z.null()])
  .optional();

export const PRE_REG_DOCUMENTARY_SITUATIONS = [
  'never_had_bi',
  'lost_bi',
  'damaged_bi',
  'expired_bi',
  'never_requested',
  'other',
] as const;

export const preRegistrationSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(3, 'Indique o nome completo (mínimo 3 caracteres).')
      .max(150, 'Nome completo demasiado longo.'),
    sex: z.enum(['M', 'F'], { message: 'Selecione o sexo.' }),
    date_of_birth: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Indique a data de nascimento no formato AAAA-MM-DD.')
      .refine(isValidDateOnly, 'Data de nascimento inválida.'),
    phone_contact: phoneSchema,
    email: z
      .union([z.literal(''), z.string().trim().email('Formato de email inválido.').max(150, 'Email demasiado longo.')])
      .optional(),
    province_id: z.string().regex(ID_RE, 'Selecione a província de residência.'),
    municipality_id: optionalGeoId,
    commune_id: optionalGeoId,
    documentary_situation: z.enum(PRE_REG_DOCUMENTARY_SITUATIONS, { message: 'Selecione a situação documental.' }),
    notes: z.string().max(1000, 'Observações demasiado longas (máximo 1000 caracteres).').optional(),
    consent_terms: z.literal(true, {
      errorMap: () => ({ message: 'É necessário aceitar os termos e a política de privacidade.' }),
    }),
    form_token: z.string().min(20, 'Sessão do formulário inválida. Recarregue a página.').max(2048),
    turnstile_token: z.string().max(4096).optional(),
    // Honeypot: campo invisível que deve permanecer vazio.
    website: z.string().max(200).optional(),
  })
  .strict();

export const trackingVerifySchema = z
  .object({
    reference: z
      .string()
      .trim()
      .regex(REFERENCE_RE, 'Referência inválida. O formato correto é SIR- seguido de 16 caracteres hexadecimais.'),
    phone_contact: phoneSchema,
  })
  .strict();

export const referenceParamSchema = z.string().trim().regex(REFERENCE_RE, 'Referência inválida.');

export const centersQuerySchema = z
  .object({
    province_id: z.string().regex(ID_RE, 'Província inválida.').optional(),
  })
  .strict();

export const newsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(20).optional(),
  })
  .strict();

export function formatZodIssues(error: z.ZodError): Array<{ field: string; message: string }> {
  return error.issues.map((issue) => {
    const field = issue.path.join('.') || '_';
    let message = issue.message;
    if (message === 'Required' || issue.code === 'invalid_type' && /received undefined/i.test(message)) {
      message = 'Campo obrigatório.';
    }
    return { field, message };
  });
}
