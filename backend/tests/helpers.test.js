const {
  HttpError,
  calculateAge,
  parseDateOnly,
  toRecordId,
  toRecordIds,
  idPart,
  ridString,
  toIso,
  toDateOnly,
  cleanString,
  ensureEnum,
  ensureInt,
  ensureBool,
  isValidEmail,
  isValidPhone,
  normalizePhone,
  cleanObject,
  SEXES,
} = require('../src/utils/helpers');

describe('helpers - idade e datas', () => {
  test('calculateAge calcula anos completos (antes e depois do aniversário)', () => {
    const ref = new Date(2026, 11, 24, 12, 0, 0); // 24/12/2026 (hora local, ao meio-dia)
    expect(calculateAge(new Date(Date.UTC(2008, 11, 24)), ref)).toBe(18);
    expect(calculateAge(new Date(Date.UTC(2008, 11, 25)), ref)).toBe(17);
    expect(calculateAge(new Date(Date.UTC(2008, 0, 1)), ref)).toBe(18);
    expect(calculateAge(new Date(Date.UTC(1990, 4, 20)), ref)).toBe(36);
    expect(calculateAge(new Date(Date.UTC(2026, 11, 24)), ref)).toBe(0);
    expect(calculateAge('data-invalida', ref)).toBeNull();
  });

  test('parseDateOnly aceita AAAA-MM-DD válidas e rejeita inválidas', () => {
    const d = parseDateOnly('2024-02-29');
    expect(d.toISOString().slice(0, 10)).toBe('2024-02-29');
    expect(() => parseDateOnly('2023-02-29')).toThrow(HttpError);
    expect(() => parseDateOnly('2024-13-01')).toThrow(HttpError);
    expect(() => parseDateOnly('20-05-1990')).toThrow(HttpError);
    expect(() => parseDateOnly('')).toThrow(HttpError);
  });

  test('toIso e toDateOnly normalizam datas', () => {
    expect(toIso('2026-12-24T10:20:30.000Z')).toBe('2026-12-24T10:20:30.000Z');
    expect(toDateOnly(new Date(Date.UTC(2026, 0, 5)))).toBe('2026-01-05');
    expect(toIso(null)).toBeNull();
    expect(toIso('invalida')).toBeNull();
  });
});

describe('helpers - identificadores RecordId', () => {
  test('toRecordId aceita RecordId, string "tabela:id" e rejeita caracteres inválidos', () => {
    const rid = toRecordId('citizens', 'abc123');
    expect(String(rid)).toContain('abc123');
    expect(idPart(toRecordId('citizens', 'citizens:abc123'))).toBe('abc123');
    expect(idPart(toRecordId('citizens', 'abc123'))).toBe('abc123');
    expect(ridString(toRecordId('citizens', 'abc123'))).toMatch(/citizens.*abc123/);
    expect(() => toRecordId('citizens', 'id com espaço')).toThrow(HttpError);
    expect(() => toRecordId('citizens', 'abc;DROP')).toThrow(HttpError);
    expect(toRecordId('citizens', '')).toBeNull();
  });

  test('toRecordIds filtra nulos e mantém a tabela', () => {
    const ids = toRecordIds('citizens', ['a', '', null, 'citizens:b']);
    expect(ids).toHaveLength(2);
    expect(ids.map(idPart)).toEqual(['a', 'b']);
  });

  test('ridString e idPart lidam com nulos e strings simples', () => {
    expect(ridString(null)).toBeNull();
    expect(idPart(null)).toBeNull();
    expect(idPart('citizens:xyz')).toBe('xyz');
    expect(idPart('xyz')).toBe('xyz');
    expect(ridString('citizens:xyz')).toBe('citizens:xyz');
  });
});

describe('helpers - validação', () => {
  test('cleanString normaliza espaços, aplica obrigatoriedade e máximo', () => {
    expect(cleanString('  João   Manuel  ')).toBe('João Manuel');
    expect(cleanString(undefined, { required: false })).toBeUndefined();
    expect(() => cleanString('   ', { required: true })).toThrow(HttpError);
    expect(() => cleanString('abcdef', { max: 3 })).toThrow(HttpError);
    expect(() => cleanString(123)).toThrow(HttpError);
  });

  test('ensureEnum, ensureInt e ensureBool', () => {
    expect(ensureEnum('M', SEXES, 'Sexo')).toBe('M');
    expect(() => ensureEnum('X', SEXES, 'Sexo')).toThrow(HttpError);
    expect(ensureInt('18', { field: 'Idade', min: 18, max: 130 })).toBe(18);
    expect(() => ensureInt(17, { field: 'Idade', min: 18, max: 130 })).toThrow(HttpError);
    expect(() => ensureInt(1.5, { field: 'Idade' })).toThrow(HttpError);
    expect(ensureBool(true)).toBe(true);
    expect(() => ensureBool('true')).toThrow(HttpError);
  });

  test('email e telefone angolano', () => {
    expect(isValidEmail('admin@sirabi.ao')).toBe(true);
    expect(isValidEmail('invalido')).toBe(false);
    expect(isValidEmail('a@b')).toBe(false);

    expect(isValidPhone('923456789')).toBe(true);
    expect(isValidPhone('+244 923 456 789')).toBe(true);
    expect(isValidPhone('923-456-789')).toBe(true);
    expect(isValidPhone('12345')).toBe(false);
    expect(isValidPhone('92345678a')).toBe(false);
    expect(normalizePhone('')).toBeUndefined();
    expect(normalizePhone('+244 923456789')).toBe('+244 923456789');
    expect(() => normalizePhone('123')).toThrow(HttpError);
  });

  test('cleanObject remove undefined e null', () => {
    expect(cleanObject({ a: 1, b: undefined, c: null, d: '' })).toEqual({ a: 1, d: '' });
  });
});
