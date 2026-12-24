-- ------------------------------
-- OPTION
-- ------------------------------

OPTION IMPORT;

-- ------------------------------
-- TABLE: audit_logs
-- ------------------------------

DEFINE TABLE audit_logs TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE action ON audit_logs TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE details ON audit_logs TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE ip_address ON audit_logs TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE resource ON audit_logs TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE resource_id ON audit_logs TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE timestamp ON audit_logs TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE user ON audit_logs TYPE none | record<users> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE user_email ON audit_logs TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE user_role ON audit_logs TYPE string PERMISSIONS FULL;

DEFINE INDEX audit_resource_idx ON audit_logs FIELDS resource;
DEFINE INDEX audit_timestamp_idx ON audit_logs FIELDS timestamp;
DEFINE INDEX audit_user_idx ON audit_logs FIELDS user;


-- ------------------------------
-- TABLE DATA: audit_logs
-- ------------------------------

INSERT [ { action: 'UPDATE', details: '{"from_status":"necessita_orientacao","to_status":"em_acompanhamento","status_changed":true,"fields":["status","notes_text","status_history"]}', id: audit_logs:44obelj8tf0z3086lv9r, ip_address: '::ffff:127.0.0.1', resource: 'document_processes', resource_id: '9uajbk90vm4i79wluynx', timestamp: d'2026-12-24T01:38:31.059Z', user: users:v0ezeqiats3thn2oodne, user_email: 'agente1798076308463@sirabi.ao', user_role: 'agent' }, { action: 'LOGIN', details: '{"email":"admin@sirabi.ao"}', id: audit_logs:64cml2ri4zakan6h48bm, ip_address: '::ffff:127.0.0.1', resource: 'auth', resource_id: '8kbfvhkchngphtca9sye', timestamp: d'2026-12-24T01:36:53.999Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' }, { action: 'UPDATE', details: '{"fields":["administrative_notes","phone_contact","is_duplicate_detected"]}', id: audit_logs:76kzraku1owjyzohbw7g, ip_address: '::ffff:127.0.0.1', resource: 'citizens', resource_id: 'rnpr4yug51yn0ccz91p6', timestamp: d'2026-12-24T01:38:30.723Z', user: users:v0ezeqiats3thn2oodne, user_email: 'agente1798076308463@sirabi.ao', user_role: 'agent' }, { action: 'CREATE', details: '{"internal_id":"SIRABI-3AE286CA","full_name":"Teste Cidadão 1798076310469","duplicate_detected":false}', id: audit_logs:8xjyssmx7ms6k69oitrx, ip_address: '::ffff:127.0.0.1', resource: 'citizens', resource_id: 'rnpr4yug51yn0ccz91p6', timestamp: d'2026-12-24T01:38:30.546Z', user: users:v0ezeqiats3thn2oodne, user_email: 'agente1798076308463@sirabi.ao', user_role: 'agent' }, { action: 'EXPORT', details: '{"format":"xls","count":2}', id: audit_logs:c4g1h01o3d2vxzitlnyy, ip_address: '::ffff:127.0.0.1', resource: 'citizens', timestamp: d'2026-12-24T01:38:31.625Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' }, { action: 'CREATE', details: '{"process_id":"9uajbk90vm4i79wluynx","activity_type":"contact_attempt"}', id: audit_logs:c91jlvvrzb16090toegf, ip_address: '::ffff:127.0.0.1', resource: 'follow_up_activities', resource_id: 'r2nmsw2wy433faa77ro2', timestamp: d'2026-12-24T01:38:31.190Z', user: users:v0ezeqiats3thn2oodne, user_email: 'agente1798076308463@sirabi.ao', user_role: 'agent' }, { action: 'LOGIN', details: '{"email":"admin@sirabi.ao"}', id: audit_logs:d4ntxp9h60ugj8whb0tk, ip_address: '::ffff:127.0.0.1', resource: 'auth', resource_id: '8kbfvhkchngphtca9sye', timestamp: d'2026-12-24T01:37:03.449Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' }, { action: 'LOGIN', details: '{"email":"admin@sirabi.ao"}', id: audit_logs:fl2wlr0uuawupii02upj, ip_address: '::ffff:127.0.0.1', resource: 'auth', resource_id: '8kbfvhkchngphtca9sye', timestamp: d'2026-12-24T01:38:27.191Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' }, { action: 'EXPORT', details: '{"format":"csv","count":2}', id: audit_logs:gvfs8g9f9t40d09m8nrh, ip_address: '::ffff:127.0.0.1', resource: 'citizens', timestamp: d'2026-12-24T01:38:31.587Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' }, { action: 'CREATE', details: '{"email":"agente1798076308463@sirabi.ao","full_name":"Agente de Teste","role":"agent"}', id: audit_logs:hruofg2rpzhtythc2p8v, ip_address: '::ffff:127.0.0.1', resource: 'users', resource_id: 'v0ezeqiats3thn2oodne', timestamp: d'2026-12-24T01:38:29.413Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' }, { action: 'CREATE', details: '{"name":"Luanda","province_id":"luanda"}', id: audit_logs:j1m3606ja6d9jnlomia8, ip_address: '::ffff:127.0.0.1', resource: 'municipalities', resource_id: '3jyrq988h1c1buhn1o10', timestamp: d'2026-12-24T01:38:28.169Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' }, { action: 'CREATE', details: '{"citizen_id":"rnpr4yug51yn0ccz91p6","status":"necessita_orientacao","initial":true}', id: audit_logs:jaeltoy2ywmxwsyd9mqs, ip_address: '::ffff:127.0.0.1', resource: 'document_processes', resource_id: '9uajbk90vm4i79wluynx', timestamp: d'2026-12-24T01:38:30.960Z', user: users:v0ezeqiats3thn2oodne, user_email: 'agente1798076308463@sirabi.ao', user_role: 'agent' }, { action: 'CREATE', details: '{"internal_id":"SIRABI-06473394","full_name":"Teste Cidadão 1798076310469","duplicate_detected":true}', id: audit_logs:k0n3765e3j5si8hz1gz7, ip_address: '::ffff:127.0.0.1', resource: 'citizens', resource_id: '0wcc5m4vd06fcv8y5fvh', timestamp: d'2026-12-24T01:38:30.623Z', user: users:v0ezeqiats3thn2oodne, user_email: 'agente1798076308463@sirabi.ao', user_role: 'agent' }, { action: 'UPDATE', details: '{"from_status":"em_acompanhamento","to_status":"bi_obtido","status_changed":true,"fields":["status","status_history","completion_date","bi_issued_date"]}', id: audit_logs:l61i8h5j8t9h9d17s584, ip_address: '::ffff:127.0.0.1', resource: 'document_processes', resource_id: '9uajbk90vm4i79wluynx', timestamp: d'2026-12-24T01:38:31.389Z', user: users:v0ezeqiats3thn2oodne, user_email: 'agente1798076308463@sirabi.ao', user_role: 'agent' }, { action: 'SEARCH', details: '{"criteria":["name","province_id"],"results":2}', id: audit_logs:mk731rb5jbd9wh60e1tu, ip_address: '::ffff:127.0.0.1', resource: 'citizens', timestamp: d'2026-12-24T01:38:30.774Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' }, { action: 'EXPORT', details: '{"format":"csv","count":1,"filters":{"status":null,"citizen_id":null,"date_from":null,"date_to":null}}', id: audit_logs:n9x2utamtlb3pspvu3yw, ip_address: '::ffff:127.0.0.1', resource: 'document_processes', timestamp: d'2026-12-24T01:38:31.669Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' }, { action: 'CREATE', details: '{"name":"Ilha de Luanda","commune_id":"8a3d8l4k4168co3c46y4"}', id: audit_logs:ql4yco2twrztcpn7uczf, ip_address: '::ffff:127.0.0.1', resource: 'neighborhoods', resource_id: '4r3rixaz88q56azx36a0', timestamp: d'2026-12-24T01:38:28.435Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' }, { action: 'LOGIN_FAILED', details: '{"email":"admin@sirabi.ao"}', id: audit_logs:sev0t1g0qflks7c8y2ub, ip_address: '::ffff:127.0.0.1', resource: 'auth', resource_id: '8kbfvhkchngphtca9sye', timestamp: d'2026-12-24T01:38:27.932Z', user_email: 'sistema', user_role: 'sistema' }, { action: 'CREATE', details: '{"citizen_id":"rnpr4yug51yn0ccz91p6","consent_type":"data_processing"}', id: audit_logs:xkuxwe40er6q84156zuv, ip_address: '::ffff:127.0.0.1', resource: 'consent_records', resource_id: 'b7ah9l6teod8c07kszrg', timestamp: d'2026-12-24T01:38:30.858Z', user: users:v0ezeqiats3thn2oodne, user_email: 'agente1798076308463@sirabi.ao', user_role: 'agent' }, { action: 'LOGIN', details: '{"email":"agente1798076308463@sirabi.ao"}', id: audit_logs:ya72maa3pdbua3jdb9i1, ip_address: '::ffff:127.0.0.1', resource: 'auth', resource_id: 'v0ezeqiats3thn2oodne', timestamp: d'2026-12-24T01:38:30.398Z', user: users:v0ezeqiats3thn2oodne, user_email: 'agente1798076308463@sirabi.ao', user_role: 'agent' }, { action: 'CREATE', details: '{"name":"Ingombota","municipality_id":"3jyrq988h1c1buhn1o10"}', id: audit_logs:zebc94tbfb7bnjzli2xq, ip_address: '::ffff:127.0.0.1', resource: 'communes', resource_id: '8a3d8l4k4168co3c46y4', timestamp: d'2026-12-24T01:38:28.291Z', user: users:8kbfvhkchngphtca9sye, user_email: 'admin@sirabi.ao', user_role: 'superadmin' } ];

-- ------------------------------
-- TABLE: citizens
-- ------------------------------

DEFINE TABLE citizens TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE administrative_notes ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE alt_phone_contact ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE birth_commune ON citizens TYPE none | record<communes> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE birth_municipality ON citizens TYPE none | record<municipalities> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE birth_province ON citizens TYPE none | record<provinces> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE calculated_age ON citizens TYPE int PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_at ON citizens TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE current_commune ON citizens TYPE none | record<communes> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE current_municipality ON citizens TYPE none | record<municipalities> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE current_neighborhood ON citizens TYPE none | record<neighborhoods> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE current_province ON citizens TYPE none | record<provinces> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE date_of_birth ON citizens TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE dependents_count ON citizens TYPE int DEFAULT 0 PERMISSIONS FULL;
DEFINE FIELD OVERWRITE documentary_situation ON citizens TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE duplicate_candidates ON citizens TYPE array<record<citizens>> DEFAULT [] PERMISSIONS FULL;
DEFINE FIELD OVERWRITE duplicate_candidates.* ON citizens TYPE record<citizens> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE education_level ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE father_name ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE full_name ON citizens TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE internal_id ON citizens TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE is_duplicate_detected ON citizens TYPE bool DEFAULT false PERMISSIONS FULL;
DEFINE FIELD OVERWRITE known_as ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE location_reference ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE marital_status ON citizens TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE mother_name ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE nationality ON citizens TYPE string DEFAULT 'Angolana' PERMISSIONS FULL;
DEFINE FIELD OVERWRITE naturality ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE phone_contact ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE profession ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE registered_by ON citizens TYPE none | record<registration_agents> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE registered_by_user ON citizens TYPE none | record<users> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE registration_date ON citizens TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE residence_type ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE sex ON citizens TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE spouse_name ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE street_address ON citizens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE updated_at ON citizens TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE vulnerability_status ON citizens TYPE bool DEFAULT false PERMISSIONS FULL;

DEFINE INDEX citizens_age_idx ON citizens FIELDS calculated_age;
DEFINE INDEX citizens_agent_idx ON citizens FIELDS registered_by;
DEFINE INDEX citizens_dob_idx ON citizens FIELDS date_of_birth;
DEFINE INDEX citizens_duplicate_idx ON citizens FIELDS is_duplicate_detected;
DEFINE INDEX citizens_internal_id_idx ON citizens FIELDS internal_id UNIQUE;
DEFINE INDEX citizens_municipality_idx ON citizens FIELDS current_municipality;
DEFINE INDEX citizens_name_idx ON citizens FIELDS full_name;
DEFINE INDEX citizens_province_idx ON citizens FIELDS current_province;
DEFINE INDEX citizens_sex_idx ON citizens FIELDS sex;
DEFINE INDEX citizens_situation_idx ON citizens FIELDS documentary_situation;


-- ------------------------------
-- TABLE DATA: citizens
-- ------------------------------

INSERT [ { calculated_age: 36, created_at: d'2026-12-24T01:38:30.603Z', current_province: provinces:luanda, date_of_birth: d'1990-05-20T00:00:00Z', dependents_count: 0, documentary_situation: 'lost_bi', duplicate_candidates: [citizens:rnpr4yug51yn0ccz91p6], full_name: 'Teste Cidadão 1798076310469', id: citizens:0wcc5m4vd06fcv8y5fvh, internal_id: 'SIRABI-06473394', is_duplicate_detected: true, marital_status: 'solteiro', nationality: 'Angolana', registered_by_user: users:v0ezeqiats3thn2oodne, registration_date: d'2026-12-24T01:38:30.603Z', sex: 'M', updated_at: d'2026-12-24T01:38:30.603Z', vulnerability_status: false }, { administrative_notes: 'Nota de teste', calculated_age: 36, created_at: d'2026-12-24T01:38:30.494Z', current_commune: communes:8a3d8l4k4168co3c46y4, current_municipality: municipalities:3jyrq988h1c1buhn1o10, current_province: provinces:luanda, date_of_birth: d'1990-05-20T00:00:00Z', dependents_count: 0, documentary_situation: 'bi_obtido', duplicate_candidates: [citizens:0wcc5m4vd06fcv8y5fvh], full_name: 'Teste Cidadão 1798076310469', id: citizens:rnpr4yug51yn0ccz91p6, internal_id: 'SIRABI-3AE286CA', is_duplicate_detected: true, marital_status: 'solteiro', nationality: 'Angolana', phone_contact: '924456789', registered_by_user: users:v0ezeqiats3thn2oodne, registration_date: d'2026-12-24T01:38:30.494Z', sex: 'M', updated_at: d'2026-12-24T01:38:31.291Z', vulnerability_status: false } ];

-- ------------------------------
-- TABLE: communes
-- ------------------------------

DEFINE TABLE communes TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE code ON communes TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_at ON communes TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE is_active ON communes TYPE bool DEFAULT true PERMISSIONS FULL;
DEFINE FIELD OVERWRITE municipality ON communes TYPE record<municipalities> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE name ON communes TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE updated_at ON communes TYPE datetime PERMISSIONS FULL;

DEFINE INDEX communes_municipality_idx ON communes FIELDS municipality;
DEFINE INDEX communes_unique_idx ON communes FIELDS municipality, name UNIQUE;


-- ------------------------------
-- TABLE DATA: communes
-- ------------------------------

INSERT [ { created_at: d'2026-12-24T01:38:28.231Z', id: communes:8a3d8l4k4168co3c46y4, is_active: true, municipality: municipalities:3jyrq988h1c1buhn1o10, name: 'Ingombota', updated_at: d'2026-12-24T01:38:28.231Z' } ];

-- ------------------------------
-- TABLE: consent_records
-- ------------------------------

DEFINE TABLE consent_records TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE citizen ON consent_records TYPE record<citizens> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE consent_date ON consent_records TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE consent_type ON consent_records TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_at ON consent_records TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE is_active ON consent_records TYPE bool DEFAULT true PERMISSIONS FULL;
DEFINE FIELD OVERWRITE obtained_by ON consent_records TYPE none | record<users> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE purpose ON consent_records TYPE string PERMISSIONS FULL;

DEFINE INDEX consent_citizen_idx ON consent_records FIELDS citizen;


-- ------------------------------
-- TABLE DATA: consent_records
-- ------------------------------

INSERT [ { citizen: citizens:rnpr4yug51yn0ccz91p6, consent_date: d'2026-12-24T01:38:30.811Z', consent_type: 'data_processing', created_at: d'2026-12-24T01:38:30.811Z', id: consent_records:b7ah9l6teod8c07kszrg, is_active: true, obtained_by: users:v0ezeqiats3thn2oodne, purpose: 'Registo e acompanhamento SIRABI' } ];

-- ------------------------------
-- TABLE: document_processes
-- ------------------------------

DEFINE TABLE document_processes TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE bi_issued_date ON document_processes TYPE none | datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE citizen ON document_processes TYPE record<citizens> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE completion_date ON document_processes TYPE none | datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_at ON document_processes TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_by ON document_processes TYPE none | record<users> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE current_step ON document_processes TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE diligences_text ON document_processes TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE notes_text ON document_processes TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE process_end_date ON document_processes TYPE none | datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE process_end_reason ON document_processes TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE start_agent ON document_processes TYPE none | record<registration_agents> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE start_date ON document_processes TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE status ON document_processes TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE status_history ON document_processes TYPE array<object> FLEXIBLE DEFAULT [] PERMISSIONS FULL;
DEFINE FIELD OVERWRITE status_history.* ON document_processes TYPE object FLEXIBLE PERMISSIONS FULL;
DEFINE FIELD OVERWRITE updated_at ON document_processes TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE updated_by ON document_processes TYPE none | record<users> PERMISSIONS FULL;

DEFINE INDEX processes_citizen_idx ON document_processes FIELDS citizen;
DEFINE INDEX processes_status_idx ON document_processes FIELDS status;


-- ------------------------------
-- TABLE DATA: document_processes
-- ------------------------------

INSERT [ { bi_issued_date: d'2026-12-24T01:38:31.259Z', citizen: citizens:rnpr4yug51yn0ccz91p6, completion_date: d'2026-12-24T01:38:31.259Z', created_at: d'2026-12-24T01:38:30.890Z', created_by: users:v0ezeqiats3thn2oodne, current_step: 'necessita_orientacao', id: document_processes:9uajbk90vm4i79wluynx, notes_text: 'Em acompanhamento', start_date: d'2026-12-24T01:38:30.890Z', status: 'bi_obtido', status_history: [{ at: d'2026-12-24T01:38:30.890Z', by_user_email: 'agente1798076308463@sirabi.ao', by_user_id: 'v0ezeqiats3thn2oodne', from: NULL, to: 'necessita_orientacao' }, { at: d'2026-12-24T01:38:31.017Z', by_user_email: 'agente1798076308463@sirabi.ao', by_user_id: 'v0ezeqiats3thn2oodne', from: 'necessita_orientacao', to: 'em_acompanhamento' }, { at: d'2026-12-24T01:38:31.259Z', by_user_email: 'agente1798076308463@sirabi.ao', by_user_id: 'v0ezeqiats3thn2oodne', from: 'em_acompanhamento', to: 'bi_obtido' }], updated_at: d'2026-12-24T01:38:31.259Z', updated_by: users:v0ezeqiats3thn2oodne } ];

-- ------------------------------
-- TABLE: follow_up_activities
-- ------------------------------

DEFINE TABLE follow_up_activities TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE activity_date ON follow_up_activities TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE activity_type ON follow_up_activities TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE agent ON follow_up_activities TYPE none | record<registration_agents> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_at ON follow_up_activities TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_by ON follow_up_activities TYPE none | record<users> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE description ON follow_up_activities TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE process ON follow_up_activities TYPE record<document_processes> PERMISSIONS FULL;

DEFINE INDEX follow_up_process_idx ON follow_up_activities FIELDS process;


-- ------------------------------
-- TABLE DATA: follow_up_activities
-- ------------------------------

INSERT [ { activity_date: d'2026-12-24T01:38:31.102Z', activity_type: 'contact_attempt', created_at: d'2026-12-24T01:38:31.102Z', created_by: users:v0ezeqiats3thn2oodne, description: 'Contacto telefónico realizado', id: follow_up_activities:r2nmsw2wy433faa77ro2, process: document_processes:9uajbk90vm4i79wluynx } ];

-- ------------------------------
-- TABLE: municipalities
-- ------------------------------

DEFINE TABLE municipalities TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE code ON municipalities TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_at ON municipalities TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE is_active ON municipalities TYPE bool DEFAULT true PERMISSIONS FULL;
DEFINE FIELD OVERWRITE name ON municipalities TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE province ON municipalities TYPE record<provinces> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE updated_at ON municipalities TYPE datetime PERMISSIONS FULL;

DEFINE INDEX municipalities_province_idx ON municipalities FIELDS province;
DEFINE INDEX municipalities_unique_idx ON municipalities FIELDS province, name UNIQUE;


-- ------------------------------
-- TABLE DATA: municipalities
-- ------------------------------

INSERT [ { created_at: d'2026-12-24T01:38:28.109Z', id: municipalities:3jyrq988h1c1buhn1o10, is_active: true, name: 'Luanda', province: provinces:luanda, updated_at: d'2026-12-24T01:38:28.109Z' } ];

-- ------------------------------
-- TABLE: neighborhoods
-- ------------------------------

DEFINE TABLE neighborhoods TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE code ON neighborhoods TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE commune ON neighborhoods TYPE record<communes> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_at ON neighborhoods TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE is_active ON neighborhoods TYPE bool DEFAULT true PERMISSIONS FULL;
DEFINE FIELD OVERWRITE name ON neighborhoods TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE updated_at ON neighborhoods TYPE datetime PERMISSIONS FULL;

DEFINE INDEX neighborhoods_commune_idx ON neighborhoods FIELDS commune;
DEFINE INDEX neighborhoods_unique_idx ON neighborhoods FIELDS commune, name UNIQUE;


-- ------------------------------
-- TABLE DATA: neighborhoods
-- ------------------------------

INSERT [ { commune: communes:8a3d8l4k4168co3c46y4, created_at: d'2026-12-24T01:38:28.349Z', id: neighborhoods:4r3rixaz88q56azx36a0, is_active: true, name: 'Ilha de Luanda', updated_at: d'2026-12-24T01:38:28.349Z' } ];

-- ------------------------------
-- TABLE: password_reset_tokens
-- ------------------------------

DEFINE TABLE password_reset_tokens TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE created_at ON password_reset_tokens TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE expires_at ON password_reset_tokens TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE requested_ip ON password_reset_tokens TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE token_hash ON password_reset_tokens TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE used_at ON password_reset_tokens TYPE none | datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE user ON password_reset_tokens TYPE record<users> PERMISSIONS FULL;

DEFINE INDEX password_reset_token_hash_idx ON password_reset_tokens FIELDS token_hash UNIQUE;
DEFINE INDEX password_reset_user_idx ON password_reset_tokens FIELDS user;


-- ------------------------------
-- TABLE DATA: password_reset_tokens
-- ------------------------------


-- ------------------------------
-- TABLE: permissions
-- ------------------------------

DEFINE TABLE permissions TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE action ON permissions TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE code ON permissions TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_at ON permissions TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE description ON permissions TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE resource ON permissions TYPE string PERMISSIONS FULL;

DEFINE INDEX permissions_code_idx ON permissions FIELDS code UNIQUE;


-- ------------------------------
-- TABLE DATA: permissions
-- ------------------------------

INSERT [ { action: 'read', code: 'audit:read', created_at: d'2026-12-24T01:36:31.368879Z', description: 'Consultar registos de auditoria', id: permissions:audit_read, resource: 'audit' }, { action: 'consent', code: 'citizen:consent', created_at: d'2026-12-24T01:36:31.086124900Z', description: 'Registar consentimentos', id: permissions:citizen_consent, resource: 'citizen' }, { action: 'create', code: 'citizen:create', created_at: d'2026-12-24T01:36:30.964089900Z', description: 'Registar cidadãos', id: permissions:citizen_create, resource: 'citizen' }, { action: 'delete', code: 'citizen:delete', created_at: d'2026-12-24T01:36:31.019625Z', description: 'Eliminar cidadãos', id: permissions:citizen_delete, resource: 'citizen' }, { action: 'export', code: 'citizen:export', created_at: d'2026-12-24T01:36:31.053316500Z', description: 'Exportar dados de cidadãos', id: permissions:citizen_export, resource: 'citizen' }, { action: 'read', code: 'citizen:read', created_at: d'2026-12-24T01:36:30.936478Z', description: 'Consultar cidadãos', id: permissions:citizen_read, resource: 'citizen' }, { action: 'update', code: 'citizen:update', created_at: d'2026-12-24T01:36:30.992199800Z', description: 'Atualizar cidadãos', id: permissions:citizen_update, resource: 'citizen' }, { action: 'read', code: 'dashboard:read', created_at: d'2026-12-24T01:36:30.881034400Z', description: 'Consultar painel estatístico', id: permissions:dashboard_read, resource: 'dashboard' }, { action: 'manage', code: 'geography:manage', created_at: d'2026-12-24T01:36:31.246746600Z', description: 'Gerir geografia e agentes', id: permissions:geography_manage, resource: 'geography' }, { action: 'read', code: 'geography:read', created_at: d'2026-12-24T01:36:31.218957800Z', description: 'Consultar geografia', id: permissions:geography_read, resource: 'geography' }, { action: 'create', code: 'process:create', created_at: d'2026-12-24T01:36:31.151622900Z', description: 'Criar processos de BI', id: permissions:process_create, resource: 'process' }, { action: 'read', code: 'process:read', created_at: d'2026-12-24T01:36:31.114095500Z', description: 'Consultar processos de BI', id: permissions:process_read, resource: 'process' }, { action: 'update', code: 'process:update', created_at: d'2026-12-24T01:36:31.191287900Z', description: 'Atualizar processos de BI', id: permissions:process_update, resource: 'process' }, { action: 'read', code: 'report:read', created_at: d'2026-12-24T01:36:31.424320900Z', description: 'Consultar e exportar relatórios', id: permissions:report_read, resource: 'report' }, { action: 'manage', code: 'user:manage', created_at: d'2026-12-24T01:36:31.302245300Z', description: 'Gerir utilizadores', id: permissions:user_manage, resource: 'user' }, { action: 'read', code: 'user:read', created_at: d'2026-12-24T01:36:31.274398500Z', description: 'Consultar utilizadores', id: permissions:user_read, resource: 'user' } ];

-- ------------------------------
-- TABLE: process_attachments
-- ------------------------------

DEFINE TABLE process_attachments TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE mime_type ON process_attachments TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE original_name ON process_attachments TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE process ON process_attachments TYPE record<document_processes> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE size_bytes ON process_attachments TYPE int PERMISSIONS FULL;
DEFINE FIELD OVERWRITE stored_name ON process_attachments TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE uploaded_at ON process_attachments TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE uploaded_by ON process_attachments TYPE none | record<users> PERMISSIONS FULL;

DEFINE INDEX process_attachments_process_idx ON process_attachments FIELDS process;


-- ------------------------------
-- TABLE DATA: process_attachments
-- ------------------------------


-- ------------------------------
-- TABLE: provinces
-- ------------------------------

DEFINE TABLE provinces TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE code ON provinces TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_at ON provinces TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE is_active ON provinces TYPE bool DEFAULT true PERMISSIONS FULL;
DEFINE FIELD OVERWRITE name ON provinces TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE updated_at ON provinces TYPE datetime PERMISSIONS FULL;

DEFINE INDEX provinces_code_idx ON provinces FIELDS code UNIQUE;
DEFINE INDEX provinces_name_idx ON provinces FIELDS name UNIQUE;


-- ------------------------------
-- TABLE DATA: provinces
-- ------------------------------

INSERT [ { code: 'BGO', created_at: d'2026-12-24T01:36:33.093192100Z', id: provinces:bengo, is_active: true, name: 'Bengo', updated_at: d'2026-12-24T01:36:33.093192100Z' }, { code: 'BGU', created_at: d'2026-12-24T01:36:33.144084200Z', id: provinces:benguela, is_active: true, name: 'Benguela', updated_at: d'2026-12-24T01:36:33.144084200Z' }, { code: 'BIE', created_at: d'2026-12-24T01:36:33.243964900Z', id: provinces:bie, is_active: true, name: 'Bié', updated_at: d'2026-12-24T01:36:33.243964900Z' }, { code: 'CAB', created_at: d'2026-12-24T01:36:33.288419800Z', id: provinces:cabinda, is_active: true, name: 'Cabinda', updated_at: d'2026-12-24T01:36:33.288419800Z' }, { code: 'CCU', created_at: d'2026-12-24T01:36:33.371831600Z', id: provinces:cuando_cubango, is_active: true, name: 'Cuando Cubango', updated_at: d'2026-12-24T01:36:33.371831600Z' }, { code: 'CNO', created_at: d'2026-12-24T01:36:33.455251500Z', id: provinces:cuanza_norte, is_active: true, name: 'Cuanza Norte', updated_at: d'2026-12-24T01:36:33.455251500Z' }, { code: 'CSU', created_at: d'2026-12-24T01:36:33.588250400Z', id: provinces:cuanza_sul, is_active: true, name: 'Cuanza Sul', updated_at: d'2026-12-24T01:36:33.588250400Z' }, { code: 'CNN', created_at: d'2026-12-24T01:36:33.649818100Z', id: provinces:cunene, is_active: true, name: 'Cunene', updated_at: d'2026-12-24T01:36:33.649818100Z' }, { code: 'HUA', created_at: d'2026-12-24T01:36:33.699371400Z', id: provinces:huambo, is_active: true, name: 'Huambo', updated_at: d'2026-12-24T01:36:33.699371400Z' }, { code: 'HUI', created_at: d'2026-12-24T01:36:33.727367200Z', id: provinces:huila, is_active: true, name: 'Huíla', updated_at: d'2026-12-24T01:36:33.727367200Z' }, { code: 'LUA', created_at: d'2026-12-24T01:36:33.754679400Z', id: provinces:luanda, is_active: true, name: 'Luanda', updated_at: d'2026-12-24T01:36:33.754679400Z' }, { code: 'LNO', created_at: d'2026-12-24T01:36:33.782739500Z', id: provinces:lunda_norte, is_active: true, name: 'Lunda Norte', updated_at: d'2026-12-24T01:36:33.782739500Z' }, { code: 'LSU', created_at: d'2026-12-24T01:36:33.810265300Z', id: provinces:lunda_sul, is_active: true, name: 'Lunda Sul', updated_at: d'2026-12-24T01:36:33.810265300Z' }, { code: 'MAL', created_at: d'2026-12-24T01:36:33.838115Z', id: provinces:malanje, is_active: true, name: 'Malanje', updated_at: d'2026-12-24T01:36:33.838115Z' }, { code: 'MOX', created_at: d'2026-12-24T01:36:33.865655500Z', id: provinces:moxico, is_active: true, name: 'Moxico', updated_at: d'2026-12-24T01:36:33.865655500Z' }, { code: 'NAM', created_at: d'2026-12-24T01:36:33.893882600Z', id: provinces:namibe, is_active: true, name: 'Namibe', updated_at: d'2026-12-24T01:36:33.893882600Z' }, { code: 'UIG', created_at: d'2026-12-24T01:36:33.921209600Z', id: provinces:uige, is_active: true, name: 'Uíge', updated_at: d'2026-12-24T01:36:33.921209600Z' }, { code: 'ZAI', created_at: d'2026-12-24T01:36:33.949300900Z', id: provinces:zaire, is_active: true, name: 'Zaire', updated_at: d'2026-12-24T01:36:33.949300900Z' } ];

-- ------------------------------
-- TABLE: registration_agents
-- ------------------------------

DEFINE TABLE registration_agents TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE commune ON registration_agents TYPE none | record<communes> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE created_at ON registration_agents TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE full_name ON registration_agents TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE is_active ON registration_agents TYPE bool DEFAULT true PERMISSIONS FULL;
DEFINE FIELD OVERWRITE municipality ON registration_agents TYPE none | record<municipalities> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE neighborhood ON registration_agents TYPE none | record<neighborhoods> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE phone_contact ON registration_agents TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE province ON registration_agents TYPE none | record<provinces> PERMISSIONS FULL;
DEFINE FIELD OVERWRITE registration_number ON registration_agents TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE updated_at ON registration_agents TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE user ON registration_agents TYPE none | record<users> PERMISSIONS FULL;

DEFINE INDEX registration_agents_number_idx ON registration_agents FIELDS registration_number UNIQUE;
DEFINE INDEX registration_agents_province_idx ON registration_agents FIELDS province;


-- ------------------------------
-- TABLE DATA: registration_agents
-- ------------------------------


-- ------------------------------
-- TABLE: role_permissions
-- ------------------------------

DEFINE TABLE role_permissions TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE created_at ON role_permissions TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE permission ON role_permissions TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE role ON role_permissions TYPE string PERMISSIONS FULL;

DEFINE INDEX role_permissions_unique_idx ON role_permissions FIELDS role, permission UNIQUE;


-- ------------------------------
-- TABLE DATA: role_permissions
-- ------------------------------

INSERT [ { created_at: d'2026-12-24T01:36:32.029491400Z', id: role_permissions:admin__audit_read, permission: 'audit:read', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.680136400Z', id: role_permissions:admin__citizen_consent, permission: 'citizen:consent', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.535374200Z', id: role_permissions:admin__citizen_create, permission: 'citizen:create', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.591090900Z', id: role_permissions:admin__citizen_delete, permission: 'citizen:delete', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.635174300Z', id: role_permissions:admin__citizen_export, permission: 'citizen:export', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.507400200Z', id: role_permissions:admin__citizen_read, permission: 'citizen:read', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.563015400Z', id: role_permissions:admin__citizen_update, permission: 'citizen:update', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.451973800Z', id: role_permissions:admin__dashboard_read, permission: 'dashboard:read', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.896286700Z', id: role_permissions:admin__geography_manage, permission: 'geography:manage', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.868509100Z', id: role_permissions:admin__geography_read, permission: 'geography:read', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.812930300Z', id: role_permissions:admin__process_create, permission: 'process:create', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.757706200Z', id: role_permissions:admin__process_read, permission: 'process:read', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.841246100Z', id: role_permissions:admin__process_update, permission: 'process:update', role: 'admin' }, { created_at: d'2026-12-24T01:36:32.057043100Z', id: role_permissions:admin__report_read, permission: 'report:read', role: 'admin' }, { created_at: d'2026-12-24T01:36:32.001783800Z', id: role_permissions:admin__user_manage, permission: 'user:manage', role: 'admin' }, { created_at: d'2026-12-24T01:36:31.953835500Z', id: role_permissions:admin__user_read, permission: 'user:read', role: 'admin' }, { created_at: d'2026-12-24T01:36:32.705594800Z', id: role_permissions:agent__citizen_consent, permission: 'citizen:consent', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.623075400Z', id: role_permissions:agent__citizen_create, permission: 'citizen:create', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.678285Z', id: role_permissions:agent__citizen_export, permission: 'citizen:export', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.593899400Z', id: role_permissions:agent__citizen_read, permission: 'citizen:read', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.650116300Z', id: role_permissions:agent__citizen_update, permission: 'citizen:update', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.556380800Z', id: role_permissions:agent__dashboard_read, permission: 'dashboard:read', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.816894900Z', id: role_permissions:agent__geography_read, permission: 'geography:read', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.761238700Z', id: role_permissions:agent__process_create, permission: 'process:create', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.734041100Z', id: role_permissions:agent__process_read, permission: 'process:read', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.789364800Z', id: role_permissions:agent__process_update, permission: 'process:update', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.844896300Z', id: role_permissions:agent__report_read, permission: 'report:read', role: 'agent' }, { created_at: d'2026-12-24T01:36:32.993375200Z', id: role_permissions:auditor__audit_read, permission: 'audit:read', role: 'auditor' }, { created_at: d'2026-12-24T01:36:32.900481500Z', id: role_permissions:auditor__citizen_read, permission: 'citizen:read', role: 'auditor' }, { created_at: d'2026-12-24T01:36:32.872260700Z', id: role_permissions:auditor__dashboard_read, permission: 'dashboard:read', role: 'auditor' }, { created_at: d'2026-12-24T01:36:32.955856900Z', id: role_permissions:auditor__geography_read, permission: 'geography:read', role: 'auditor' }, { created_at: d'2026-12-24T01:36:32.927869100Z', id: role_permissions:auditor__process_read, permission: 'process:read', role: 'auditor' }, { created_at: d'2026-12-24T01:36:33.022552100Z', id: role_permissions:auditor__report_read, permission: 'report:read', role: 'auditor' }, { created_at: d'2026-12-24T01:36:32.501092Z', id: role_permissions:supervisor__audit_read, permission: 'audit:read', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.223714Z', id: role_permissions:supervisor__citizen_consent, permission: 'citizen:consent', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.140279600Z', id: role_permissions:supervisor__citizen_create, permission: 'citizen:create', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.195814300Z', id: role_permissions:supervisor__citizen_export, permission: 'citizen:export', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.112617700Z', id: role_permissions:supervisor__citizen_read, permission: 'citizen:read', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.168252Z', id: role_permissions:supervisor__citizen_update, permission: 'citizen:update', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.084792500Z', id: role_permissions:supervisor__dashboard_read, permission: 'dashboard:read', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.445560700Z', id: role_permissions:supervisor__geography_read, permission: 'geography:read', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.334556300Z', id: role_permissions:supervisor__process_create, permission: 'process:create', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.290119100Z', id: role_permissions:supervisor__process_read, permission: 'process:read', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.389962400Z', id: role_permissions:supervisor__process_update, permission: 'process:update', role: 'supervisor' }, { created_at: d'2026-12-24T01:36:32.528380400Z', id: role_permissions:supervisor__report_read, permission: 'report:read', role: 'supervisor' } ];

-- ------------------------------
-- TABLE: roles
-- ------------------------------

DEFINE TABLE roles TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE created_at ON roles TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE description ON roles TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE is_system ON roles TYPE bool DEFAULT true PERMISSIONS FULL;
DEFINE FIELD OVERWRITE name ON roles TYPE string PERMISSIONS FULL;

DEFINE INDEX roles_name_idx ON roles FIELDS name UNIQUE;


-- ------------------------------
-- TABLE DATA: roles
-- ------------------------------

INSERT [ { created_at: d'2026-12-24T01:36:30.542779800Z', description: 'Gestão operacional, utilizadores e geografia', id: roles:admin, is_system: true, name: 'admin' }, { created_at: d'2026-12-24T01:36:30.820326900Z', description: 'Agente de registo de cidadãos', id: roles:agent, is_system: true, name: 'agent' }, { created_at: d'2026-12-24T01:36:30.853180900Z', description: 'Consulta e auditoria (apenas leitura)', id: roles:auditor, is_system: true, name: 'auditor' }, { created_at: d'2026-12-24T01:36:30.419826Z', description: 'Administrador máximo do sistema', id: roles:superadmin, is_system: true, name: 'superadmin' }, { created_at: d'2026-12-24T01:36:30.726994100Z', description: 'Supervisão de registos, processos e duplicados', id: roles:supervisor, is_system: true, name: 'supervisor' } ];

-- ------------------------------
-- TABLE: system_settings
-- ------------------------------

DEFINE TABLE system_settings TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE description ON system_settings TYPE none | string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE setting_key ON system_settings TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE setting_value ON system_settings TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE updated_at ON system_settings TYPE datetime PERMISSIONS FULL;

DEFINE INDEX system_settings_key_idx ON system_settings FIELDS setting_key UNIQUE;


-- ------------------------------
-- TABLE DATA: system_settings
-- ------------------------------

INSERT [ { description: 'Nome da aplicação', id: system_settings:app_name, setting_key: 'app_name', setting_value: 'SIRABI', updated_at: d'2026-12-24T01:36:34.015757600Z' }, { description: 'Migrações aplicadas (ficheiro, data)', id: system_settings:applied_migrations, setting_key: 'applied_migrations', setting_value: '[{"file":"001_initial_schema.sql","applied_at":"2026-12-24T01:36:30.351Z"},{"file":"002_rbac.sql","applied_at":"2026-12-24T01:36:33.061Z"},{"file":"003_provinces_and_settings.sql","applied_at":"2026-12-24T01:36:34.051Z"},{"file":"004_sessions_and_process_history.sql","applied_at":"2026-12-24T01:36:36.351Z"}]', updated_at: d'2026-12-24T01:36:36.351Z' }, { description: 'Versão do esquema aplicada', id: system_settings:schema_version, setting_key: 'schema_version', setting_value: '3', updated_at: d'2026-12-24T01:36:33.987941400Z' } ];

-- ------------------------------
-- TABLE: users
-- ------------------------------

DEFINE TABLE users TYPE NORMAL SCHEMAFULL PERMISSIONS NONE;

DEFINE FIELD OVERWRITE created_at ON users TYPE datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE email ON users TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE full_name ON users TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE is_active ON users TYPE bool DEFAULT true PERMISSIONS FULL;
DEFINE FIELD OVERWRITE last_login ON users TYPE none | datetime PERMISSIONS FULL;
DEFINE FIELD OVERWRITE password_hash ON users TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE role ON users TYPE string PERMISSIONS FULL;
DEFINE FIELD OVERWRITE token_version ON users TYPE int DEFAULT 0 PERMISSIONS FULL;
DEFINE FIELD OVERWRITE updated_at ON users TYPE datetime PERMISSIONS FULL;

DEFINE INDEX users_email_idx ON users FIELDS email UNIQUE;
DEFINE INDEX users_role_idx ON users FIELDS role;


-- ------------------------------
-- TABLE DATA: users
-- ------------------------------

INSERT [ { created_at: d'2026-12-24T01:36:36.741Z', email: 'admin@sirabi.ao', full_name: 'Administrador SIRABI', id: users:8kbfvhkchngphtca9sye, is_active: true, last_login: d'2026-12-24T01:38:27.107Z', password_hash: '$2a$12$3YclkARxbLaz.N/sfJpXW.JgRE4/lpuw9YvJseSfCDOBiqXsGqAJW', role: 'superadmin', token_version: 0, updated_at: d'2026-12-24T01:36:36.741Z' }, { created_at: d'2026-12-24T01:38:28.477Z', email: 'agente1798076308463@sirabi.ao', full_name: 'Agente de Teste', id: users:v0ezeqiats3thn2oodne, is_active: true, last_login: d'2026-12-24T01:38:29.982Z', password_hash: '$2a$12$6kNlkRm8PxfndFMoU6lwvuvy/tGiSllbB3wqyTYq7nW372KXCUyOa', role: 'agent', token_version: 0, updated_at: d'2026-12-24T01:38:28.477Z' } ];

