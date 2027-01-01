-- ============================================================
-- SIRABI - Migração 005: Portal Público (pré-registos, centros e notícias)
-- Camada pública recebe apenas pré-registos; NÃO cria cidadãos nem processos.
-- ============================================================

DEFINE TABLE IF NOT EXISTS public_pre_registrations SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS reference_code ON public_pre_registrations TYPE string;
DEFINE FIELD IF NOT EXISTS idempotency_key_hash ON public_pre_registrations TYPE string;
DEFINE FIELD IF NOT EXISTS request_hash ON public_pre_registrations TYPE string;
DEFINE FIELD IF NOT EXISTS full_name ON public_pre_registrations TYPE string;
DEFINE FIELD IF NOT EXISTS sex ON public_pre_registrations TYPE string;
DEFINE FIELD IF NOT EXISTS date_of_birth ON public_pre_registrations TYPE datetime;
DEFINE FIELD IF NOT EXISTS calculated_age ON public_pre_registrations TYPE int;
DEFINE FIELD IF NOT EXISTS phone_contact ON public_pre_registrations TYPE string;
DEFINE FIELD IF NOT EXISTS phone_hash ON public_pre_registrations TYPE string;
DEFINE FIELD IF NOT EXISTS email ON public_pre_registrations TYPE option<string>;
DEFINE FIELD IF NOT EXISTS province ON public_pre_registrations TYPE record<provinces>;
DEFINE FIELD IF NOT EXISTS municipality ON public_pre_registrations TYPE option<record<municipalities>>;
DEFINE FIELD IF NOT EXISTS commune ON public_pre_registrations TYPE option<record<communes>>;
DEFINE FIELD IF NOT EXISTS documentary_situation ON public_pre_registrations TYPE string;
DEFINE FIELD IF NOT EXISTS notes ON public_pre_registrations TYPE option<string>;
DEFINE FIELD IF NOT EXISTS status ON public_pre_registrations TYPE string DEFAULT 'recebido';
DEFINE FIELD IF NOT EXISTS status_note ON public_pre_registrations TYPE option<string>;
DEFINE FIELD IF NOT EXISTS source ON public_pre_registrations TYPE string DEFAULT 'portal_publico';
DEFINE FIELD IF NOT EXISTS consent_terms ON public_pre_registrations TYPE bool;
DEFINE FIELD IF NOT EXISTS created_at ON public_pre_registrations TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON public_pre_registrations TYPE datetime;
DEFINE INDEX IF NOT EXISTS public_pre_reg_reference_idx ON public_pre_registrations FIELDS reference_code UNIQUE;
DEFINE INDEX IF NOT EXISTS public_pre_reg_idempotency_idx ON public_pre_registrations FIELDS idempotency_key_hash UNIQUE;
DEFINE INDEX IF NOT EXISTS public_pre_reg_status_idx ON public_pre_registrations FIELDS status;
DEFINE INDEX IF NOT EXISTS public_pre_reg_created_idx ON public_pre_registrations FIELDS created_at;
DEFINE INDEX IF NOT EXISTS public_pre_reg_province_idx ON public_pre_registrations FIELDS province;

-- Histórico público de estados (usado no acompanhamento). Notas internas ficam
-- apenas em public_pre_registrations.status_note e nunca são devolvidas ao portal.
DEFINE TABLE IF NOT EXISTS public_pre_registration_events SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS pre_registration ON public_pre_registration_events TYPE record<public_pre_registrations>;
DEFINE FIELD IF NOT EXISTS status ON public_pre_registration_events TYPE string;
DEFINE FIELD IF NOT EXISTS created_at ON public_pre_registration_events TYPE datetime;
DEFINE INDEX IF NOT EXISTS public_pre_reg_events_reg_idx ON public_pre_registration_events FIELDS pre_registration;
DEFINE INDEX IF NOT EXISTS public_pre_reg_events_created_idx ON public_pre_registration_events FIELDS created_at;

-- Centros de atendimento divulgados no portal público.
DEFINE TABLE IF NOT EXISTS public_centers SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON public_centers TYPE string;
DEFINE FIELD IF NOT EXISTS province ON public_centers TYPE option<record<provinces>>;
DEFINE FIELD IF NOT EXISTS municipality ON public_centers TYPE option<record<municipalities>>;
DEFINE FIELD IF NOT EXISTS address ON public_centers TYPE option<string>;
DEFINE FIELD IF NOT EXISTS phone_contact ON public_centers TYPE option<string>;
DEFINE FIELD IF NOT EXISTS opening_hours ON public_centers TYPE option<string>;
DEFINE FIELD IF NOT EXISTS notes ON public_centers TYPE option<string>;
DEFINE FIELD IF NOT EXISTS is_active ON public_centers TYPE bool DEFAULT true;
DEFINE FIELD IF NOT EXISTS created_at ON public_centers TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON public_centers TYPE datetime;
DEFINE INDEX IF NOT EXISTS public_centers_province_idx ON public_centers FIELDS province;
DEFINE INDEX IF NOT EXISTS public_centers_active_idx ON public_centers FIELDS is_active;

-- Notícias institucionais publicadas no portal.
DEFINE TABLE IF NOT EXISTS public_news SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS slug ON public_news TYPE string;
DEFINE FIELD IF NOT EXISTS title ON public_news TYPE string;
DEFINE FIELD IF NOT EXISTS summary ON public_news TYPE string;
DEFINE FIELD IF NOT EXISTS body ON public_news TYPE string;
DEFINE FIELD IF NOT EXISTS category ON public_news TYPE string;
DEFINE FIELD IF NOT EXISTS is_published ON public_news TYPE bool DEFAULT false;
DEFINE FIELD IF NOT EXISTS published_at ON public_news TYPE option<datetime>;
DEFINE FIELD IF NOT EXISTS created_at ON public_news TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON public_news TYPE datetime;
DEFINE INDEX IF NOT EXISTS public_news_slug_idx ON public_news FIELDS slug UNIQUE;
DEFINE INDEX IF NOT EXISTS public_news_published_idx ON public_news FIELDS is_published, published_at;

-- Conteúdo inicial (institucional, sem dados pessoais).
CREATE public_centers:luanda_sede CONTENT {
  name: 'Centro de Atendimento SIRABI — Luanda',
  province: type::record('provinces', 'luanda'),
  municipality: type::record('municipalities', 'luanda'),
  address: 'Luanda, Angola',
  opening_hours: 'Dias úteis, das 08h00 às 15h30 (horário sujeito a confirmação)',
  notes: 'Atendimento mediante orientação prévia obtida através do portal ou dos canais oficiais.',
  is_active: true,
  created_at: time::now(),
  updated_at: time::now()
};

CREATE public_news:boas_vindas_portal CONTENT {
  slug: 'boas-vindas-portal-publico-sirabi',
  title: 'Portal público SIRABI: o primeiro passo para o seu Bilhete de Identidade',
  summary: 'O novo portal permite iniciar o pré-registo e acompanhar o estado do pedido de forma simples, segura e sem deslocações desnecessárias.',
  body: 'O SIRABI — Sistema de Registo e Acompanhamento de Adultos sem Bilhete de Identidade — passa a disponibilizar um portal público de acesso livre.\n\nAtravés do portal, os cidadãos adultos podem submeter um pré-registo com os seus dados essenciais e receber uma referência de acompanhamento. O pré-registo não substitui o atendimento presencial nem aprova automaticamente qualquer pedido: os serviços competentes analisam cada situação e indicam os próximos passos.\n\nA consulta do estado exige sempre a referência e o número de telefone indicado na submissão, protegendo os dados de terceiros.',
  category: 'Institucional',
  is_published: true,
  published_at: time::now(),
  created_at: time::now(),
  updated_at: time::now()
};

CREATE public_news:como_funciona_pre_registo CONTENT {
  slug: 'como-funciona-o-pre-registo',
  title: 'Como funciona o pré-registo no portal',
  summary: 'Preencha o formulário, guarde a referência e acompanhe o estado. O atendimento presencial mantém-se necessário para validar a identidade.',
  body: 'O pré-registo é gratuito e pode ser submetido a partir de qualquer dispositivo com ligação à Internet.\n\n1. Preencha os dados pessoais, de residência e a situação documental.\n2. Receba uma referência única (por exemplo, SIR-…). Guarde-a em local seguro.\n3. Acompanhe o estado através da página de acompanhamento, usando a referência e o número de telefone.\n4. Quando o estado indicar encaminhamento, dirija-se ao centro de atendimento indicado pelos serviços.\n\nNunca partilhe a sua referência ou o seu número de telefone com terceiros.',
  category: 'Guia',
  is_published: true,
  published_at: time::now(),
  created_at: time::now(),
  updated_at: time::now()
};

UPSERT system_settings:schema_version CONTENT {
  setting_key: 'schema_version',
  setting_value: '5',
  description: 'Versão do esquema aplicada',
  updated_at: time::now()
};
