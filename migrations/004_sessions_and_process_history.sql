-- ============================================================
-- SIRABI - Migração 004: sessões revogáveis, histórico de estados,
-- recuperação de palavra-passe e anexos de processos
-- ============================================================

-- Versão de sessão por utilizador: incrementada em logout, alteração de
-- palavra-passe, alteração de papel ou desativação. Tokens com versão
-- antiga deixam de ser aceites pelo middleware de autenticação.
DEFINE FIELD IF NOT EXISTS token_version ON users TYPE int DEFAULT 0;

-- Histórico de transições de estado dos processos de BI.
-- Cada entrada: { from, to, at, by_user_id, by_user_email }.
DEFINE FIELD IF NOT EXISTS status_history ON document_processes TYPE array<object> FLEXIBLE DEFAULT [];
DEFINE FIELD IF NOT EXISTS updated_by ON document_processes TYPE option<record<users>>;

-- Pedidos de reposição de palavra-passe (apenas o hash SHA-256 do token é guardado).
DEFINE TABLE IF NOT EXISTS password_reset_tokens SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS user ON password_reset_tokens TYPE record<users>;
DEFINE FIELD IF NOT EXISTS token_hash ON password_reset_tokens TYPE string;
DEFINE FIELD IF NOT EXISTS expires_at ON password_reset_tokens TYPE datetime;
DEFINE FIELD IF NOT EXISTS used_at ON password_reset_tokens TYPE option<datetime>;
DEFINE FIELD IF NOT EXISTS requested_ip ON password_reset_tokens TYPE option<string>;
DEFINE FIELD IF NOT EXISTS created_at ON password_reset_tokens TYPE datetime;
DEFINE INDEX IF NOT EXISTS password_reset_token_hash_idx ON password_reset_tokens FIELDS token_hash UNIQUE;
DEFINE INDEX IF NOT EXISTS password_reset_user_idx ON password_reset_tokens FIELDS user;

-- Metadados de anexos documentais dos processos (os ficheiros ficam em disco,
-- fora da base de dados, numa pasta gerida pela API).
DEFINE TABLE IF NOT EXISTS process_attachments SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS process ON process_attachments TYPE record<document_processes>;
DEFINE FIELD IF NOT EXISTS original_name ON process_attachments TYPE string;
DEFINE FIELD IF NOT EXISTS stored_name ON process_attachments TYPE string;
DEFINE FIELD IF NOT EXISTS mime_type ON process_attachments TYPE string;
DEFINE FIELD IF NOT EXISTS size_bytes ON process_attachments TYPE int;
DEFINE FIELD IF NOT EXISTS uploaded_by ON process_attachments TYPE option<record<users>>;
DEFINE FIELD IF NOT EXISTS uploaded_at ON process_attachments TYPE datetime;
DEFINE INDEX IF NOT EXISTS process_attachments_process_idx ON process_attachments FIELDS process;
