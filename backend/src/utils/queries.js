// Projeções SurrealQL reutilizáveis (com nomes de relações resolvidos)

const CITIZEN_SELECT = `SELECT *,
  current_province.name AS current_province_name,
  current_municipality.name AS current_municipality_name,
  current_commune.name AS current_commune_name,
  current_neighborhood.name AS current_neighborhood_name,
  birth_province.name AS birth_province_name,
  birth_municipality.name AS birth_municipality_name,
  birth_commune.name AS birth_commune_name,
  registered_by.full_name AS registered_by_name,
  registered_by_user.full_name AS registered_by_user_name
FROM citizens`;

const PROCESS_SELECT = `SELECT *,
  citizen.full_name AS citizen_name,
  citizen.internal_id AS citizen_internal_id,
  start_agent.full_name AS start_agent_name,
  created_by.full_name AS created_by_name,
  updated_by.full_name AS updated_by_name
FROM document_processes`;

const ACTIVITY_SELECT = `SELECT *,
  agent.full_name AS agent_name,
  created_by.full_name AS created_by_name,
  created_by.email AS created_by_email
FROM follow_up_activities`;

const ATTACHMENT_SELECT = `SELECT *,
  uploaded_by.full_name AS uploaded_by_name,
  uploaded_by.email AS uploaded_by_email
FROM process_attachments`;

const CONSENT_SELECT = `SELECT *,
  obtained_by.full_name AS obtained_by_name
FROM consent_records`;

module.exports = {
  CITIZEN_SELECT,
  PROCESS_SELECT,
  ACTIVITY_SELECT,
  ATTACHMENT_SELECT,
  CONSENT_SELECT,
};
