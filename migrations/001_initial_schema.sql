-- SIRABI - Migração 001: Esquema base (15 tabelas)
-- Compatível com SurrealDB 3.x (testado com SurrealDB CLI 4.0.1 / JS SDK 2.2.2)
-- Nota: executa uma única vez (controlado pela tabela system_settings).

REMOVE TABLE IF EXISTS users;

-- ============================================================
-- 1. users
-- ============================================================
DEFINE TABLE IF NOT EXISTS users SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS email ON users TYPE string;
DEFINE FIELD IF NOT EXISTS password_hash ON users TYPE string;
DEFINE FIELD IF NOT EXISTS full_name ON users TYPE string;
DEFINE FIELD IF NOT EXISTS role ON users TYPE string;
DEFINE FIELD IF NOT EXISTS is_active ON users TYPE bool DEFAULT true;
DEFINE FIELD IF NOT EXISTS last_login ON users TYPE option<datetime>;
DEFINE FIELD IF NOT EXISTS created_at ON users TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON users TYPE datetime;
DEFINE INDEX IF NOT EXISTS users_email_idx ON users FIELDS email UNIQUE;
DEFINE INDEX IF NOT EXISTS users_role_idx ON users FIELDS role;

-- ============================================================
-- 2. roles
-- ============================================================
DEFINE TABLE IF NOT EXISTS roles SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON roles TYPE string;
DEFINE FIELD IF NOT EXISTS description ON roles TYPE string;
DEFINE FIELD IF NOT EXISTS is_system ON roles TYPE bool DEFAULT true;
DEFINE FIELD IF NOT EXISTS created_at ON roles TYPE datetime;
DEFINE INDEX IF NOT EXISTS roles_name_idx ON roles FIELDS name UNIQUE;

-- ============================================================
-- 3. permissions
-- ============================================================
DEFINE TABLE IF NOT EXISTS permissions SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS code ON permissions TYPE string;
DEFINE FIELD IF NOT EXISTS description ON permissions TYPE string;
DEFINE FIELD IF NOT EXISTS resource ON permissions TYPE string;
DEFINE FIELD IF NOT EXISTS action ON permissions TYPE string;
DEFINE FIELD IF NOT EXISTS created_at ON permissions TYPE datetime;
DEFINE INDEX IF NOT EXISTS permissions_code_idx ON permissions FIELDS code UNIQUE;

-- ============================================================
-- 4. role_permissions
-- ============================================================
DEFINE TABLE IF NOT EXISTS role_permissions SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS role ON role_permissions TYPE string;
DEFINE FIELD IF NOT EXISTS permission ON role_permissions TYPE string;
DEFINE FIELD IF NOT EXISTS created_at ON role_permissions TYPE datetime;
DEFINE INDEX IF NOT EXISTS role_permissions_unique_idx ON role_permissions FIELDS role, permission UNIQUE;

-- ============================================================
-- 5. provinces
-- ============================================================
DEFINE TABLE IF NOT EXISTS provinces SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON provinces TYPE string;
DEFINE FIELD IF NOT EXISTS code ON provinces TYPE string;
DEFINE FIELD IF NOT EXISTS is_active ON provinces TYPE bool DEFAULT true;
DEFINE FIELD IF NOT EXISTS created_at ON provinces TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON provinces TYPE datetime;
DEFINE INDEX IF NOT EXISTS provinces_code_idx ON provinces FIELDS code UNIQUE;
DEFINE INDEX IF NOT EXISTS provinces_name_idx ON provinces FIELDS name UNIQUE;

-- ============================================================
-- 6. municipalities
-- ============================================================
DEFINE TABLE IF NOT EXISTS municipalities SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON municipalities TYPE string;
DEFINE FIELD IF NOT EXISTS code ON municipalities TYPE option<string>;
DEFINE FIELD IF NOT EXISTS province ON municipalities TYPE record<provinces>;
DEFINE FIELD IF NOT EXISTS is_active ON municipalities TYPE bool DEFAULT true;
DEFINE FIELD IF NOT EXISTS created_at ON municipalities TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON municipalities TYPE datetime;
DEFINE INDEX IF NOT EXISTS municipalities_province_idx ON municipalities FIELDS province;
DEFINE INDEX IF NOT EXISTS municipalities_unique_idx ON municipalities FIELDS province, name UNIQUE;

-- ============================================================
-- 7. communes
-- ============================================================
DEFINE TABLE IF NOT EXISTS communes SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON communes TYPE string;
DEFINE FIELD IF NOT EXISTS code ON communes TYPE option<string>;
DEFINE FIELD IF NOT EXISTS municipality ON communes TYPE record<municipalities>;
DEFINE FIELD IF NOT EXISTS is_active ON communes TYPE bool DEFAULT true;
DEFINE FIELD IF NOT EXISTS created_at ON communes TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON communes TYPE datetime;
DEFINE INDEX IF NOT EXISTS communes_municipality_idx ON communes FIELDS municipality;
DEFINE INDEX IF NOT EXISTS communes_unique_idx ON communes FIELDS municipality, name UNIQUE;

-- ============================================================
-- 8. neighborhoods
-- ============================================================
DEFINE TABLE IF NOT EXISTS neighborhoods SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON neighborhoods TYPE string;
DEFINE FIELD IF NOT EXISTS code ON neighborhoods TYPE option<string>;
DEFINE FIELD IF NOT EXISTS commune ON neighborhoods TYPE record<communes>;
DEFINE FIELD IF NOT EXISTS is_active ON neighborhoods TYPE bool DEFAULT true;
DEFINE FIELD IF NOT EXISTS created_at ON neighborhoods TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON neighborhoods TYPE datetime;
DEFINE INDEX IF NOT EXISTS neighborhoods_commune_idx ON neighborhoods FIELDS commune;
DEFINE INDEX IF NOT EXISTS neighborhoods_unique_idx ON neighborhoods FIELDS commune, name UNIQUE;

-- ============================================================
-- 9. registration_agents
-- ============================================================
DEFINE TABLE IF NOT EXISTS registration_agents SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS full_name ON registration_agents TYPE string;
DEFINE FIELD IF NOT EXISTS registration_number ON registration_agents TYPE string;
DEFINE FIELD IF NOT EXISTS user ON registration_agents TYPE option<record<users>>;
DEFINE FIELD IF NOT EXISTS province ON registration_agents TYPE option<record<provinces>>;
DEFINE FIELD IF NOT EXISTS municipality ON registration_agents TYPE option<record<municipalities>>;
DEFINE FIELD IF NOT EXISTS commune ON registration_agents TYPE option<record<communes>>;
DEFINE FIELD IF NOT EXISTS neighborhood ON registration_agents TYPE option<record<neighborhoods>>;
DEFINE FIELD IF NOT EXISTS phone_contact ON registration_agents TYPE option<string>;
DEFINE FIELD IF NOT EXISTS is_active ON registration_agents TYPE bool DEFAULT true;
DEFINE FIELD IF NOT EXISTS created_at ON registration_agents TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON registration_agents TYPE datetime;
DEFINE INDEX IF NOT EXISTS registration_agents_number_idx ON registration_agents FIELDS registration_number UNIQUE;
DEFINE INDEX IF NOT EXISTS registration_agents_province_idx ON registration_agents FIELDS province;

-- ============================================================
-- 10. citizens
-- ============================================================
DEFINE TABLE IF NOT EXISTS citizens SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS internal_id ON citizens TYPE string;
DEFINE FIELD IF NOT EXISTS full_name ON citizens TYPE string;
DEFINE FIELD IF NOT EXISTS known_as ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS sex ON citizens TYPE string;
DEFINE FIELD IF NOT EXISTS date_of_birth ON citizens TYPE datetime;
DEFINE FIELD IF NOT EXISTS calculated_age ON citizens TYPE int;
DEFINE FIELD IF NOT EXISTS marital_status ON citizens TYPE string;
DEFINE FIELD IF NOT EXISTS nationality ON citizens TYPE string DEFAULT 'Angolana';
DEFINE FIELD IF NOT EXISTS naturality ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS birth_province ON citizens TYPE option<record<provinces>>;
DEFINE FIELD IF NOT EXISTS birth_municipality ON citizens TYPE option<record<municipalities>>;
DEFINE FIELD IF NOT EXISTS birth_commune ON citizens TYPE option<record<communes>>;
DEFINE FIELD IF NOT EXISTS father_name ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS mother_name ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS spouse_name ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS dependents_count ON citizens TYPE int DEFAULT 0;
DEFINE FIELD IF NOT EXISTS current_province ON citizens TYPE option<record<provinces>>;
DEFINE FIELD IF NOT EXISTS current_municipality ON citizens TYPE option<record<municipalities>>;
DEFINE FIELD IF NOT EXISTS current_commune ON citizens TYPE option<record<communes>>;
DEFINE FIELD IF NOT EXISTS current_neighborhood ON citizens TYPE option<record<neighborhoods>>;
DEFINE FIELD IF NOT EXISTS street_address ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS location_reference ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS residence_type ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS phone_contact ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS alt_phone_contact ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS documentary_situation ON citizens TYPE string;
DEFINE FIELD IF NOT EXISTS profession ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS education_level ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS vulnerability_status ON citizens TYPE bool DEFAULT false;
DEFINE FIELD IF NOT EXISTS administrative_notes ON citizens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS registration_date ON citizens TYPE datetime;
DEFINE FIELD IF NOT EXISTS registered_by ON citizens TYPE option<record<registration_agents>>;
DEFINE FIELD IF NOT EXISTS registered_by_user ON citizens TYPE option<record<users>>;
DEFINE FIELD IF NOT EXISTS is_duplicate_detected ON citizens TYPE bool DEFAULT false;
DEFINE FIELD IF NOT EXISTS duplicate_candidates ON citizens TYPE array<record<citizens>> DEFAULT [];
DEFINE FIELD IF NOT EXISTS created_at ON citizens TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON citizens TYPE datetime;
DEFINE INDEX IF NOT EXISTS citizens_internal_id_idx ON citizens FIELDS internal_id UNIQUE;
DEFINE INDEX IF NOT EXISTS citizens_name_idx ON citizens FIELDS full_name;
DEFINE INDEX IF NOT EXISTS citizens_dob_idx ON citizens FIELDS date_of_birth;
DEFINE INDEX IF NOT EXISTS citizens_age_idx ON citizens FIELDS calculated_age;
DEFINE INDEX IF NOT EXISTS citizens_sex_idx ON citizens FIELDS sex;
DEFINE INDEX IF NOT EXISTS citizens_situation_idx ON citizens FIELDS documentary_situation;
DEFINE INDEX IF NOT EXISTS citizens_province_idx ON citizens FIELDS current_province;
DEFINE INDEX IF NOT EXISTS citizens_municipality_idx ON citizens FIELDS current_municipality;
DEFINE INDEX IF NOT EXISTS citizens_agent_idx ON citizens FIELDS registered_by;
DEFINE INDEX IF NOT EXISTS citizens_duplicate_idx ON citizens FIELDS is_duplicate_detected;

-- ============================================================
-- 11. document_processes
-- ============================================================
DEFINE TABLE IF NOT EXISTS document_processes SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS citizen ON document_processes TYPE record<citizens>;
DEFINE FIELD IF NOT EXISTS status ON document_processes TYPE string;
DEFINE FIELD IF NOT EXISTS start_date ON document_processes TYPE datetime;
DEFINE FIELD IF NOT EXISTS start_agent ON document_processes TYPE option<record<registration_agents>>;
DEFINE FIELD IF NOT EXISTS current_step ON document_processes TYPE string;
DEFINE FIELD IF NOT EXISTS diligences_text ON document_processes TYPE option<string>;
DEFINE FIELD IF NOT EXISTS notes_text ON document_processes TYPE option<string>;
DEFINE FIELD IF NOT EXISTS completion_date ON document_processes TYPE option<datetime>;
DEFINE FIELD IF NOT EXISTS bi_issued_date ON document_processes TYPE option<datetime>;
DEFINE FIELD IF NOT EXISTS process_end_date ON document_processes TYPE option<datetime>;
DEFINE FIELD IF NOT EXISTS process_end_reason ON document_processes TYPE option<string>;
DEFINE FIELD IF NOT EXISTS created_by ON document_processes TYPE option<record<users>>;
DEFINE FIELD IF NOT EXISTS created_at ON document_processes TYPE datetime;
DEFINE FIELD IF NOT EXISTS updated_at ON document_processes TYPE datetime;
DEFINE INDEX IF NOT EXISTS processes_citizen_idx ON document_processes FIELDS citizen;
DEFINE INDEX IF NOT EXISTS processes_status_idx ON document_processes FIELDS status;

-- ============================================================
-- 12. follow_up_activities
-- ============================================================
DEFINE TABLE IF NOT EXISTS follow_up_activities SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS process ON follow_up_activities TYPE record<document_processes>;
DEFINE FIELD IF NOT EXISTS activity_type ON follow_up_activities TYPE string;
DEFINE FIELD IF NOT EXISTS description ON follow_up_activities TYPE string;
DEFINE FIELD IF NOT EXISTS agent ON follow_up_activities TYPE option<record<registration_agents>>;
DEFINE FIELD IF NOT EXISTS activity_date ON follow_up_activities TYPE datetime;
DEFINE FIELD IF NOT EXISTS created_by ON follow_up_activities TYPE option<record<users>>;
DEFINE FIELD IF NOT EXISTS created_at ON follow_up_activities TYPE datetime;
DEFINE INDEX IF NOT EXISTS follow_up_process_idx ON follow_up_activities FIELDS process;

-- ============================================================
-- 13. audit_logs
-- ============================================================
DEFINE TABLE IF NOT EXISTS audit_logs SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS user ON audit_logs TYPE option<record<users>>;
DEFINE FIELD IF NOT EXISTS user_email ON audit_logs TYPE string;
DEFINE FIELD IF NOT EXISTS user_role ON audit_logs TYPE string;
DEFINE FIELD IF NOT EXISTS action ON audit_logs TYPE string;
DEFINE FIELD IF NOT EXISTS resource ON audit_logs TYPE string;
DEFINE FIELD IF NOT EXISTS resource_id ON audit_logs TYPE option<string>;
DEFINE FIELD IF NOT EXISTS details ON audit_logs TYPE option<string>;
DEFINE FIELD IF NOT EXISTS ip_address ON audit_logs TYPE string;
DEFINE FIELD IF NOT EXISTS timestamp ON audit_logs TYPE datetime;
DEFINE INDEX IF NOT EXISTS audit_timestamp_idx ON audit_logs FIELDS timestamp;
DEFINE INDEX IF NOT EXISTS audit_user_idx ON audit_logs FIELDS user;
DEFINE INDEX IF NOT EXISTS audit_resource_idx ON audit_logs FIELDS resource;

-- ============================================================
-- 14. consent_records
-- ============================================================
DEFINE TABLE IF NOT EXISTS consent_records SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS citizen ON consent_records TYPE record<citizens>;
DEFINE FIELD IF NOT EXISTS consent_type ON consent_records TYPE string;
DEFINE FIELD IF NOT EXISTS consent_date ON consent_records TYPE datetime;
DEFINE FIELD IF NOT EXISTS obtained_by ON consent_records TYPE option<record<users>>;
DEFINE FIELD IF NOT EXISTS purpose ON consent_records TYPE string;
DEFINE FIELD IF NOT EXISTS is_active ON consent_records TYPE bool DEFAULT true;
DEFINE FIELD IF NOT EXISTS created_at ON consent_records TYPE datetime;
DEFINE INDEX IF NOT EXISTS consent_citizen_idx ON consent_records FIELDS citizen;

-- ============================================================
-- 15. system_settings
-- ============================================================
DEFINE TABLE IF NOT EXISTS system_settings SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS setting_key ON system_settings TYPE string;
DEFINE FIELD IF NOT EXISTS setting_value ON system_settings TYPE string;
DEFINE FIELD IF NOT EXISTS description ON system_settings TYPE option<string>;
DEFINE FIELD IF NOT EXISTS updated_at ON system_settings TYPE datetime;
DEFINE INDEX IF NOT EXISTS system_settings_key_idx ON system_settings FIELDS setting_key UNIQUE;
