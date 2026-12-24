-- SIRABI - Migração 002: Papéis (roles), permissões e mapeamento RBAC

-- ============================================================
-- Roles
-- ============================================================
CREATE roles:superadmin CONTENT { name: 'superadmin', description: 'Administrador máximo do sistema', is_system: true, created_at: time::now() };
CREATE roles:admin CONTENT { name: 'admin', description: 'Gestão operacional, utilizadores e geografia', is_system: true, created_at: time::now() };
CREATE roles:supervisor CONTENT { name: 'supervisor', description: 'Supervisão de registos, processos e duplicados', is_system: true, created_at: time::now() };
CREATE roles:agent CONTENT { name: 'agent', description: 'Agente de registo de cidadãos', is_system: true, created_at: time::now() };
CREATE roles:auditor CONTENT { name: 'auditor', description: 'Consulta e auditoria (apenas leitura)', is_system: true, created_at: time::now() };

-- ============================================================
-- Permissões
-- ============================================================
CREATE permissions:dashboard_read CONTENT { code: 'dashboard:read', description: 'Consultar painel estatístico', resource: 'dashboard', action: 'read', created_at: time::now() };
CREATE permissions:citizen_read CONTENT { code: 'citizen:read', description: 'Consultar cidadãos', resource: 'citizen', action: 'read', created_at: time::now() };
CREATE permissions:citizen_create CONTENT { code: 'citizen:create', description: 'Registar cidadãos', resource: 'citizen', action: 'create', created_at: time::now() };
CREATE permissions:citizen_update CONTENT { code: 'citizen:update', description: 'Atualizar cidadãos', resource: 'citizen', action: 'update', created_at: time::now() };
CREATE permissions:citizen_delete CONTENT { code: 'citizen:delete', description: 'Eliminar cidadãos', resource: 'citizen', action: 'delete', created_at: time::now() };
CREATE permissions:citizen_export CONTENT { code: 'citizen:export', description: 'Exportar dados de cidadãos', resource: 'citizen', action: 'export', created_at: time::now() };
CREATE permissions:citizen_consent CONTENT { code: 'citizen:consent', description: 'Registar consentimentos', resource: 'citizen', action: 'consent', created_at: time::now() };
CREATE permissions:process_read CONTENT { code: 'process:read', description: 'Consultar processos de BI', resource: 'process', action: 'read', created_at: time::now() };
CREATE permissions:process_create CONTENT { code: 'process:create', description: 'Criar processos de BI', resource: 'process', action: 'create', created_at: time::now() };
CREATE permissions:process_update CONTENT { code: 'process:update', description: 'Atualizar processos de BI', resource: 'process', action: 'update', created_at: time::now() };
CREATE permissions:geography_read CONTENT { code: 'geography:read', description: 'Consultar geografia', resource: 'geography', action: 'read', created_at: time::now() };
CREATE permissions:geography_manage CONTENT { code: 'geography:manage', description: 'Gerir geografia e agentes', resource: 'geography', action: 'manage', created_at: time::now() };
CREATE permissions:user_read CONTENT { code: 'user:read', description: 'Consultar utilizadores', resource: 'user', action: 'read', created_at: time::now() };
CREATE permissions:user_manage CONTENT { code: 'user:manage', description: 'Gerir utilizadores', resource: 'user', action: 'manage', created_at: time::now() };
CREATE permissions:audit_read CONTENT { code: 'audit:read', description: 'Consultar registos de auditoria', resource: 'audit', action: 'read', created_at: time::now() };
CREATE permissions:report_read CONTENT { code: 'report:read', description: 'Consultar e exportar relatórios', resource: 'report', action: 'read', created_at: time::now() };

-- ============================================================
-- Mapeamento role -> permissões
-- ============================================================
-- admin
CREATE role_permissions:admin__dashboard_read CONTENT { role: 'admin', permission: 'dashboard:read', created_at: time::now() };
CREATE role_permissions:admin__citizen_read CONTENT { role: 'admin', permission: 'citizen:read', created_at: time::now() };
CREATE role_permissions:admin__citizen_create CONTENT { role: 'admin', permission: 'citizen:create', created_at: time::now() };
CREATE role_permissions:admin__citizen_update CONTENT { role: 'admin', permission: 'citizen:update', created_at: time::now() };
CREATE role_permissions:admin__citizen_delete CONTENT { role: 'admin', permission: 'citizen:delete', created_at: time::now() };
CREATE role_permissions:admin__citizen_export CONTENT { role: 'admin', permission: 'citizen:export', created_at: time::now() };
CREATE role_permissions:admin__citizen_consent CONTENT { role: 'admin', permission: 'citizen:consent', created_at: time::now() };
CREATE role_permissions:admin__process_read CONTENT { role: 'admin', permission: 'process:read', created_at: time::now() };
CREATE role_permissions:admin__process_create CONTENT { role: 'admin', permission: 'process:create', created_at: time::now() };
CREATE role_permissions:admin__process_update CONTENT { role: 'admin', permission: 'process:update', created_at: time::now() };
CREATE role_permissions:admin__geography_read CONTENT { role: 'admin', permission: 'geography:read', created_at: time::now() };
CREATE role_permissions:admin__geography_manage CONTENT { role: 'admin', permission: 'geography:manage', created_at: time::now() };
CREATE role_permissions:admin__user_read CONTENT { role: 'admin', permission: 'user:read', created_at: time::now() };
CREATE role_permissions:admin__user_manage CONTENT { role: 'admin', permission: 'user:manage', created_at: time::now() };
CREATE role_permissions:admin__audit_read CONTENT { role: 'admin', permission: 'audit:read', created_at: time::now() };
CREATE role_permissions:admin__report_read CONTENT { role: 'admin', permission: 'report:read', created_at: time::now() };

-- supervisor
CREATE role_permissions:supervisor__dashboard_read CONTENT { role: 'supervisor', permission: 'dashboard:read', created_at: time::now() };
CREATE role_permissions:supervisor__citizen_read CONTENT { role: 'supervisor', permission: 'citizen:read', created_at: time::now() };
CREATE role_permissions:supervisor__citizen_create CONTENT { role: 'supervisor', permission: 'citizen:create', created_at: time::now() };
CREATE role_permissions:supervisor__citizen_update CONTENT { role: 'supervisor', permission: 'citizen:update', created_at: time::now() };
CREATE role_permissions:supervisor__citizen_export CONTENT { role: 'supervisor', permission: 'citizen:export', created_at: time::now() };
CREATE role_permissions:supervisor__citizen_consent CONTENT { role: 'supervisor', permission: 'citizen:consent', created_at: time::now() };
CREATE role_permissions:supervisor__process_read CONTENT { role: 'supervisor', permission: 'process:read', created_at: time::now() };
CREATE role_permissions:supervisor__process_create CONTENT { role: 'supervisor', permission: 'process:create', created_at: time::now() };
CREATE role_permissions:supervisor__process_update CONTENT { role: 'supervisor', permission: 'process:update', created_at: time::now() };
CREATE role_permissions:supervisor__geography_read CONTENT { role: 'supervisor', permission: 'geography:read', created_at: time::now() };
CREATE role_permissions:supervisor__audit_read CONTENT { role: 'supervisor', permission: 'audit:read', created_at: time::now() };
CREATE role_permissions:supervisor__report_read CONTENT { role: 'supervisor', permission: 'report:read', created_at: time::now() };

-- agent
CREATE role_permissions:agent__dashboard_read CONTENT { role: 'agent', permission: 'dashboard:read', created_at: time::now() };
CREATE role_permissions:agent__citizen_read CONTENT { role: 'agent', permission: 'citizen:read', created_at: time::now() };
CREATE role_permissions:agent__citizen_create CONTENT { role: 'agent', permission: 'citizen:create', created_at: time::now() };
CREATE role_permissions:agent__citizen_update CONTENT { role: 'agent', permission: 'citizen:update', created_at: time::now() };
CREATE role_permissions:agent__citizen_export CONTENT { role: 'agent', permission: 'citizen:export', created_at: time::now() };
CREATE role_permissions:agent__citizen_consent CONTENT { role: 'agent', permission: 'citizen:consent', created_at: time::now() };
CREATE role_permissions:agent__process_read CONTENT { role: 'agent', permission: 'process:read', created_at: time::now() };
CREATE role_permissions:agent__process_create CONTENT { role: 'agent', permission: 'process:create', created_at: time::now() };
CREATE role_permissions:agent__process_update CONTENT { role: 'agent', permission: 'process:update', created_at: time::now() };
CREATE role_permissions:agent__geography_read CONTENT { role: 'agent', permission: 'geography:read', created_at: time::now() };
CREATE role_permissions:agent__report_read CONTENT { role: 'agent', permission: 'report:read', created_at: time::now() };

-- auditor
CREATE role_permissions:auditor__dashboard_read CONTENT { role: 'auditor', permission: 'dashboard:read', created_at: time::now() };
CREATE role_permissions:auditor__citizen_read CONTENT { role: 'auditor', permission: 'citizen:read', created_at: time::now() };
CREATE role_permissions:auditor__process_read CONTENT { role: 'auditor', permission: 'process:read', created_at: time::now() };
CREATE role_permissions:auditor__geography_read CONTENT { role: 'auditor', permission: 'geography:read', created_at: time::now() };
CREATE role_permissions:auditor__audit_read CONTENT { role: 'auditor', permission: 'audit:read', created_at: time::now() };
CREATE role_permissions:auditor__report_read CONTENT { role: 'auditor', permission: 'report:read', created_at: time::now() };
