export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  last_login: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface AuthResponse {
  success: boolean;
  token: string;
  user: User;
  permissions: string[];
}

export interface MeResponse {
  success: boolean;
  user: User;
  permissions: string[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface Citizen {
  id: string;
  internal_id: string;
  full_name: string;
  known_as: string | null;
  sex: string;
  date_of_birth: string | null;
  calculated_age: number | null;
  marital_status: string | null;
  nationality: string | null;
  documentary_situation: string | null;
  phone_contact: string | null;
  current_province: string | null;
  current_province_id: string | null;
  current_municipality: string | null;
  current_municipality_id: string | null;
  current_commune: string | null;
  current_commune_id: string | null;
  current_neighborhood: string | null;
  current_neighborhood_id: string | null;
  registered_by: string | null;
  registered_by_id: string | null;
  registered_by_user: string | null;
  registration_date: string | null;
  is_duplicate_detected: boolean;
  vulnerability_status: boolean;
  created_at: string | null;
  updated_at: string | null;

  // Campos disponíveis no detalhe
  naturality?: string | null;
  birth_province?: string | null;
  birth_province_id?: string | null;
  birth_municipality?: string | null;
  birth_municipality_id?: string | null;
  birth_commune?: string | null;
  birth_commune_id?: string | null;
  father_name?: string | null;
  mother_name?: string | null;
  spouse_name?: string | null;
  dependents_count?: number;
  street_address?: string | null;
  location_reference?: string | null;
  residence_type?: string | null;
  alt_phone_contact?: string | null;
  profession?: string | null;
  education_level?: string | null;
  administrative_notes?: string | null;
  duplicate_candidates?: string[];
  processes?: Process[];
  consents?: Consent[];
}

export interface Activity {
  id: string;
  process_id: string;
  activity_type: string;
  description: string;
  agent_id: string | null;
  agent: string | null;
  activity_date: string | null;
  created_by: string | null;
  created_at: string | null;
}

export interface Process {
  id: string;
  citizen_id: string | null;
  citizen_name: string | null;
  citizen_internal_id: string | null;
  status: string;
  current_step: string;
  start_date: string | null;
  start_agent_id: string | null;
  start_agent: string | null;
  diligences_text: string | null;
  notes_text: string | null;
  completion_date: string | null;
  bi_issued_date: string | null;
  process_end_date: string | null;
  process_end_reason: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string | null;
  updated_at: string | null;
  activities?: Activity[];
  attachments?: Attachment[];
  status_history?: ProcessStatusHistory[];
}

export interface Attachment {
  id: string;
  process_id: string;
  original_name: string | null;
  mime_type: string | null;
  size_bytes: number;
  uploaded_by: string | null;
  uploaded_at: string | null;
}

export interface ProcessStatusHistory {
  from: string | null;
  to: string | null;
  at: string | null;
  by_user_id: string | null;
  by_user_email: string | null;
}

export interface Consent {
  id: string;
  citizen_id: string | null;
  consent_type: string;
  purpose: string;
  consent_date: string | null;
  obtained_by: string | null;
  is_active: boolean;
  created_at: string | null;
}

export interface DuplicateCandidate {
  id: string;
  internal_id: string;
  full_name: string;
  date_of_birth?: string;
  calculated_age?: number;
  phone_contact?: string | null;
  documentary_situation?: string | null;
}

export interface CitizenResponse {
  success: boolean;
  citizen: Citizen;
  duplicate_warning?: string | null;
  duplicates?: DuplicateCandidate[];
}

export interface CitizenListResponse {
  success: boolean;
  citizens: Citizen[];
  pagination: Pagination;
}

export interface GeoItem {
  id: string;
  name: string;
  code: string | null;
  is_active: boolean;
  province_id?: string | null;
  municipality_id?: string | null;
  commune_id?: string | null;
}

export interface Agent {
  id: string;
  full_name: string;
  registration_number: string;
  user_id: string | null;
  user_email: string | null;
  province_id: string | null;
  province: string | null;
  municipality_id: string | null;
  municipality: string | null;
  commune_id: string | null;
  commune: string | null;
  neighborhood_id: string | null;
  neighborhood: string | null;
  phone_contact: string | null;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface RoleInfo {
  id: string;
  name: string;
  description: string;
  is_system: boolean;
  permissions: string[];
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  user_email: string | null;
  user_role: string | null;
  action: string;
  resource: string;
  resource_id: string | null;
  details: unknown;
  ip_address: string | null;
  timestamp: string | null;
}

export interface DashboardStats {
  total_citizens: number;
  citizens_with_bi: number;
  citizens_without_bi: number;
  vulnerability_count: number;
  processes_total: number;
  active_processes: number;
  completed_processes: number;
  pending_processes: number;
  by_sex: Record<string, number>;
  by_age_group: Record<string, number>;
  by_situation: Record<string, number>;
  by_province: { name: string; count: number }[];
  by_process_status: Record<string, number>;
  recent_registrations: { month: string; count: number }[];
  recent_citizens: Citizen[];
  generated_at: string;
}

export interface ReportSummary {
  generated_at: string;
  total_citizens: number;
  total_processes: number;
  by_province: { name: string; count: number }[];
  by_situation: { code: string; label: string; count: number }[];
  by_status: { code: string; label: string; count: number }[];
}

export interface DuplicateCheckResponse {
  success: boolean;
  has_duplicates: boolean;
  total: number;
  duplicates: DuplicateCandidate[];
}

export interface PreRegistration {
  id: string;
  reference: string;
  full_name: string;
  sex: string;
  date_of_birth: string | null;
  calculated_age: number;
  phone_contact: string;
  email: string | null;
  province_id: string | null;
  province: string | null;
  municipality_id: string | null;
  municipality: string | null;
  commune_id: string | null;
  commune: string | null;
  documentary_situation: string;
  documentary_situation_label: string;
  notes: string | null;
  status: string;
  status_label: string;
  status_note: string | null;
  source: string;
  consent_terms: boolean;
  created_at: string | null;
  updated_at: string | null;
}
