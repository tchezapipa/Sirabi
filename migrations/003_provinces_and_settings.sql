-- SIRABI - Migração 003: Províncias de Angola (18 províncias históricas)
-- Nota: a reforma administrativa de 2024 criou as províncias de Icolo e Bengo,
-- Cuando, Cubango e Moxico Leste. As mesmas podem ser adicionadas via API/UI de
-- gestão geográfica (permissão geography:manage) ou por migração própria.

CREATE provinces:bengo CONTENT { name: 'Bengo', code: 'BGO', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:benguela CONTENT { name: 'Benguela', code: 'BGU', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:bie CONTENT { name: 'Bié', code: 'BIE', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:cabinda CONTENT { name: 'Cabinda', code: 'CAB', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:cuando_cubango CONTENT { name: 'Cuando Cubango', code: 'CCU', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:cuanza_norte CONTENT { name: 'Cuanza Norte', code: 'CNO', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:cuanza_sul CONTENT { name: 'Cuanza Sul', code: 'CSU', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:cunene CONTENT { name: 'Cunene', code: 'CNN', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:huambo CONTENT { name: 'Huambo', code: 'HUA', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:huila CONTENT { name: 'Huíla', code: 'HUI', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:luanda CONTENT { name: 'Luanda', code: 'LUA', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:lunda_norte CONTENT { name: 'Lunda Norte', code: 'LNO', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:lunda_sul CONTENT { name: 'Lunda Sul', code: 'LSU', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:malanje CONTENT { name: 'Malanje', code: 'MAL', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:moxico CONTENT { name: 'Moxico', code: 'MOX', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:namibe CONTENT { name: 'Namibe', code: 'NAM', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:uige CONTENT { name: 'Uíge', code: 'UIG', is_active: true, created_at: time::now(), updated_at: time::now() };
CREATE provinces:zaire CONTENT { name: 'Zaire', code: 'ZAI', is_active: true, created_at: time::now(), updated_at: time::now() };

-- Configurações iniciais do sistema
CREATE system_settings:schema_version CONTENT { setting_key: 'schema_version', setting_value: '3', description: 'Versão do esquema aplicada', updated_at: time::now() };
CREATE system_settings:app_name CONTENT { setting_key: 'app_name', setting_value: 'SIRABI', description: 'Nome da aplicação', updated_at: time::now() };
