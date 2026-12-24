export interface Option {
  value: string;
  label: string;
}

export const SEX_OPTIONS: Option[] = [
  { value: 'M', label: 'Masculino' },
  { value: 'F', label: 'Feminino' },
];
export const SEX_LABELS: Record<string, string> = { M: 'Masculino', F: 'Feminino' };

export const MARITAL_OPTIONS: Option[] = [
  { value: 'solteiro', label: 'Solteiro(a)' },
  { value: 'casado', label: 'Casado(a)' },
  { value: 'divorciado', label: 'Divorciado(a)' },
  { value: 'viuvo', label: 'Viúvo(a)' },
  { value: 'uniao_facto', label: 'União de facto' },
];

export const SITUATION_OPTIONS: Option[] = [
  { value: 'never_had_bi', label: 'Nunca teve BI' },
  { value: 'lost_bi', label: 'Perdeu o BI' },
  { value: 'damaged_bi', label: 'BI danificado' },
  { value: 'expired_bi', label: 'BI expirado' },
  { value: 'never_requested', label: 'Nunca solicitou BI' },
  { value: 'other', label: 'Outra situação' },
  { value: 'bi_obtido', label: 'BI obtido' },
];

export const PROCESS_STATUS_OPTIONS: Option[] = [
  { value: 'sem_processo', label: 'Sem processo iniciado' },
  { value: 'necessita_orientacao', label: 'Necessita de orientação' },
  { value: 'documentacao_preparatoria', label: 'Documentação preparatória' },
  { value: 'processo_iniciado', label: 'Processo iniciado' },
  { value: 'em_acompanhamento', label: 'Em acompanhamento' },
  { value: 'bi_obtido', label: 'BI obtido' },
  { value: 'suspenso', label: 'Suspenso' },
  { value: 'encerrado', label: 'Encerrado' },
];

export const ACTIVITY_TYPE_OPTIONS: Option[] = [
  { value: 'contact_attempt', label: 'Tentativa de contacto' },
  { value: 'visit', label: 'Visita' },
  { value: 'document_guidance', label: 'Orientação documental' },
  { value: 'bi_delivery', label: 'Entrega de BI' },
  { value: 'note', label: 'Nota' },
  { value: 'other', label: 'Outra' },
];

export const CONSENT_TYPE_OPTIONS: Option[] = [
  { value: 'data_processing', label: 'Tratamento de dados' },
  { value: 'data_sharing', label: 'Partilha de dados' },
  { value: 'contact', label: 'Contacto' },
  { value: 'image_use', label: 'Uso de imagem' },
  { value: 'other', label: 'Outro' },
];

export const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Superadministrador',
  admin: 'Administrador',
  supervisor: 'Supervisor',
  agent: 'Agente de registo',
  auditor: 'Auditor',
};

export const AGE_GROUP_LABELS: Record<string, string> = {
  '18-25': '18 a 25 anos',
  '26-40': '26 a 40 anos',
  '41-60': '41 a 60 anos',
  '60+': 'Mais de 60 anos',
};

export const TERMINAL_STATUSES = ['bi_obtido', 'encerrado'];

/** Transições de estado permitidas entre estados não terminais (espelha o backend). */
export const PROCESS_TRANSITIONS: Record<string, string[]> = {
  sem_processo: ['necessita_orientacao', 'documentacao_preparatoria', 'processo_iniciado', 'em_acompanhamento', 'suspenso', 'encerrado'],
  necessita_orientacao: ['documentacao_preparatoria', 'processo_iniciado', 'em_acompanhamento', 'suspenso', 'encerrado'],
  documentacao_preparatoria: ['processo_iniciado', 'em_acompanhamento', 'bi_obtido', 'suspenso', 'encerrado'],
  processo_iniciado: ['documentacao_preparatoria', 'em_acompanhamento', 'bi_obtido', 'suspenso', 'encerrado'],
  em_acompanhamento: ['documentacao_preparatoria', 'processo_iniciado', 'bi_obtido', 'suspenso', 'encerrado'],
  suspenso: ['necessita_orientacao', 'documentacao_preparatoria', 'processo_iniciado', 'em_acompanhamento', 'encerrado'],
  bi_obtido: [],
  encerrado: [],
};

/** Próximos estados válidos para um dado estado (exclui o próprio estado, usado no seletor de transição). */
export function nextStatuses(currentStatus: string): string[] {
  return (PROCESS_TRANSITIONS[currentStatus] || []).filter((s) => s !== currentStatus);
}

function toOptionRecord(options: Option[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const o of options) out[o.value] = o.label;
  return out;
}

export const SITUATION_LABELS = toOptionRecord(SITUATION_OPTIONS);
export const PROCESS_STATUS_LABELS = toOptionRecord(PROCESS_STATUS_OPTIONS);
export const ACTIVITY_TYPE_LABELS = toOptionRecord(ACTIVITY_TYPE_OPTIONS);
export const CONSENT_TYPE_LABELS = toOptionRecord(CONSENT_TYPE_OPTIONS);
export const MARITAL_LABELS = toOptionRecord(MARITAL_OPTIONS);

export function labelOf(map: Record<string, string>, key: string | null | undefined): string {
  if (!key) return '—';
  return map[key] || key;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Formata data como DD/MM/AAAA (UTC). */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/** Formata data e hora como DD/MM/AAAA HH:mm (UTC). */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function formatMonthLabel(value: string): string {
  const [y, m] = value.split('-');
  return m ? `${m}/${y}` : value;
}

/** Idade em anos completos a partir de 'YYYY-MM-DD'. */
export function ageFromDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const today = new Date();
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age -= 1;
  return age;
}

export function statusTone(status: string): string {
  switch (status) {
    case 'bi_obtido': return 'success';
    case 'encerrado': return 'neutral';
    case 'suspenso': return 'warning';
    case 'sem_processo': return 'neutral';
    case 'necessita_orientacao': return 'warning';
    default: return 'info';
  }
}
