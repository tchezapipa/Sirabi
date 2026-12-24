const { idPart, toIso, toDateOnly } = require('./helpers');

function serializeCitizenBase(c) {
  return {
    id: idPart(c.id),
    internal_id: c.internal_id ?? null,
    full_name: c.full_name ?? null,
    known_as: c.known_as || null,
    sex: c.sex ?? null,
    date_of_birth: toDateOnly(c.date_of_birth),
    calculated_age: c.calculated_age ?? null,
    marital_status: c.marital_status ?? null,
    nationality: c.nationality ?? null,
    documentary_situation: c.documentary_situation ?? null,
    phone_contact: c.phone_contact || null,
    current_province: c.current_province_name || null,
    current_province_id: idPart(c.current_province),
    current_municipality: c.current_municipality_name || null,
    current_municipality_id: idPart(c.current_municipality),
    current_commune: c.current_commune_name || null,
    current_commune_id: idPart(c.current_commune),
    current_neighborhood: c.current_neighborhood_name || null,
    current_neighborhood_id: idPart(c.current_neighborhood),
    registered_by: c.registered_by_name || null,
    registered_by_id: idPart(c.registered_by),
    registered_by_user: c.registered_by_user_name || null,
    registration_date: toIso(c.registration_date),
    is_duplicate_detected: Boolean(c.is_duplicate_detected),
    vulnerability_status: Boolean(c.vulnerability_status),
    created_at: toIso(c.created_at),
    updated_at: toIso(c.updated_at),
  };
}

function serializeCitizenDetail(c) {
  return {
    ...serializeCitizenBase(c),
    naturality: c.naturality || null,
    birth_province: c.birth_province_name || null,
    birth_province_id: idPart(c.birth_province),
    birth_municipality: c.birth_municipality_name || null,
    birth_municipality_id: idPart(c.birth_municipality),
    birth_commune: c.birth_commune_name || null,
    birth_commune_id: idPart(c.birth_commune),
    father_name: c.father_name || null,
    mother_name: c.mother_name || null,
    spouse_name: c.spouse_name || null,
    dependents_count: c.dependents_count ?? 0,
    street_address: c.street_address || null,
    location_reference: c.location_reference || null,
    residence_type: c.residence_type || null,
    alt_phone_contact: c.alt_phone_contact || null,
    profession: c.profession || null,
    education_level: c.education_level || null,
    administrative_notes: c.administrative_notes || null,
    duplicate_candidates: Array.isArray(c.duplicate_candidates) ? c.duplicate_candidates.map((v) => idPart(v)) : [],
  };
}

function serializeProcess(p) {
  return {
    id: idPart(p.id),
    citizen_id: idPart(p.citizen),
    citizen_name: p.citizen_name || null,
    citizen_internal_id: p.citizen_internal_id || null,
    status: p.status ?? null,
    current_step: p.current_step ?? null,
    start_date: toIso(p.start_date),
    start_agent_id: idPart(p.start_agent),
    start_agent: p.start_agent_name || null,
    diligences_text: p.diligences_text || null,
    notes_text: p.notes_text || null,
    completion_date: toIso(p.completion_date),
    bi_issued_date: toIso(p.bi_issued_date),
    process_end_date: toIso(p.process_end_date),
    process_end_reason: p.process_end_reason || null,
    created_by: p.created_by_name || null,
    updated_by: p.updated_by_name || null,
    status_history: Array.isArray(p.status_history)
      ? p.status_history.map((h) => ({
        from: h.from ?? null,
        to: h.to ?? null,
        at: toIso(h.at),
        by_user_id: h.by_user_id ?? null,
        by_user_email: h.by_user_email ?? null,
      }))
      : [],
    created_at: toIso(p.created_at),
    updated_at: toIso(p.updated_at),
  };
}

function serializeAttachment(a) {
  return {
    id: idPart(a.id),
    process_id: idPart(a.process),
    original_name: a.original_name ?? null,
    mime_type: a.mime_type ?? null,
    size_bytes: a.size_bytes ?? 0,
    uploaded_by: a.uploaded_by_name || a.uploaded_by_email || null,
    uploaded_at: toIso(a.uploaded_at),
  };
}

function serializeActivity(a) {
  return {
    id: idPart(a.id),
    process_id: idPart(a.process),
    activity_type: a.activity_type ?? null,
    description: a.description ?? null,
    agent_id: idPart(a.agent),
    agent: a.agent_name || null,
    activity_date: toIso(a.activity_date),
    created_by: a.created_by_name || a.created_by_email || null,
    created_at: toIso(a.created_at),
  };
}

function serializeConsent(c) {
  return {
    id: idPart(c.id),
    citizen_id: idPart(c.citizen),
    consent_type: c.consent_type ?? null,
    purpose: c.purpose ?? null,
    consent_date: toIso(c.consent_date),
    obtained_by: c.obtained_by_name || null,
    is_active: Boolean(c.is_active),
    created_at: toIso(c.created_at),
  };
}

function serializeAudit(a) {
  let details = null;
  if (a.details) {
    try { details = JSON.parse(a.details); } catch { details = a.details; }
  }
  return {
    id: idPart(a.id),
    user_id: idPart(a.user),
    user_email: a.user_email || null,
    user_role: a.user_role || null,
    action: a.action ?? null,
    resource: a.resource ?? null,
    resource_id: a.resource_id || null,
    details,
    ip_address: a.ip_address || null,
    timestamp: toIso(a.timestamp),
  };
}

function serializeAgent(a) {
  return {
    id: idPart(a.id),
    full_name: a.full_name ?? null,
    registration_number: a.registration_number ?? null,
    user_id: idPart(a.user),
    user_email: a.user_email || null,
    province_id: idPart(a.province),
    province: a.province_name || null,
    municipality_id: idPart(a.municipality),
    municipality: a.municipality_name || null,
    commune_id: idPart(a.commune),
    commune: a.commune_name || null,
    neighborhood_id: idPart(a.neighborhood),
    neighborhood: a.neighborhood_name || null,
    phone_contact: a.phone_contact || null,
    is_active: Boolean(a.is_active),
    created_at: toIso(a.created_at),
    updated_at: toIso(a.updated_at),
  };
}

module.exports = {
  serializeCitizenBase,
  serializeCitizenDetail,
  serializeProcess,
  serializeActivity,
  serializeAttachment,
  serializeConsent,
  serializeAudit,
  serializeAgent,
};
