export interface Commune {
  id: string;
  name: string;
}

export interface Municipality {
  id: string;
  name: string;
  communes: Commune[];
}

export interface Province {
  id: string;
  name: string;
  code: string | null;
  municipalities: Municipality[];
}

export interface Center {
  id: string;
  name: string;
  province_id: string | null;
  province: string | null;
  municipality_id: string | null;
  municipality: string | null;
  address: string | null;
  phone_contact: string | null;
  opening_hours: string | null;
  notes: string | null;
}

export interface NewsItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  category: string;
  published_at: string | null;
}

export interface Statistics {
  citizens_registered: number;
  citizens_with_bi: number;
  processes_total: number;
  processes_active: number;
  processes_completed: number;
  provinces_total: number;
  municipalities_total: number;
  generated_at: string;
}

export interface PublicConfig {
  success: boolean;
  api_version: string;
  turnstile_site_key: string | null;
  form_token_ttl_seconds: number;
  form_token_min_submit_seconds: number;
}

export interface FormTokenResponse {
  success: boolean;
  form_token: string;
  expires_in: number;
  min_submit_seconds: number;
}

export type PreRegistrationStatus = 'recebido' | 'em_analise' | 'encaminhado' | 'concluido' | 'rejeitado';

export interface PreRegistrationResult {
  success: boolean;
  replayed?: boolean;
  reference: string;
  status: PreRegistrationStatus;
  status_label: string;
  submitted_at: string;
}

export interface TimelineEvent {
  status: PreRegistrationStatus;
  status_label: string;
  created_at: string;
}

export interface PublicPreRegistration {
  reference: string;
  status: PreRegistrationStatus;
  status_label: string;
  province: string | null;
  submitted_at: string;
  updated_at: string;
  timeline: TimelineEvent[];
}

export interface TrackingVerifyResult {
  success: boolean;
  tracking_token: string;
  token_type: string;
  expires_in: number;
  pre_registration: PublicPreRegistration;
}

export interface TrackingGetResult {
  success: boolean;
  pre_registration: PublicPreRegistration;
}

export interface PreRegistrationPayload {
  full_name: string;
  sex: 'M' | 'F';
  date_of_birth: string;
  phone_contact: string;
  email?: string;
  province_id: string;
  municipality_id?: string;
  commune_id?: string;
  documentary_situation: string;
  notes?: string;
  consent_terms: true;
  form_token: string;
  turnstile_token?: string;
  website?: string;
}
