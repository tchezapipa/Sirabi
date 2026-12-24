/**
 * SIRABI - Backups lógicos do SurrealDB (surreal export) com retenção.
 *
 * - Execução manual: npm run backup  (ou POST /api/system/backup, user:manage)
 * - Execução agendada: BACKUP_ENABLED=true no backend/.env; intervalo em
 *   BACKUP_INTERVAL_HOURS; BACKUP_ON_START=true para executar no arranque.
 * - Retenção: ficheiros sirabi-*.surql mais antigos que BACKUP_RETENTION_DAYS
 *   são removidos após cada backup bem-sucedido.
 * - O restauro é manual (surreal import) e está documentado no README.
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const config = require('./config');

let lastBackup = null;
let timer = null;
let running = false;

function pad(n) { return String(n).padStart(2, '0'); }

function stamp(d = new Date()) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function listBackupFiles(dir = config.backup.dir) {
  try {
    return fs.readdirSync(dir).filter((f) => /^sirabi-\d{8}-\d{6}\.surql$/.test(f));
  } catch {
    return [];
  }
}

/** Remove backups com idade superior a retentionDays. Devolve os nomes removidos. */
function pruneOldBackups(now = new Date(), dir = config.backup.dir, retentionDays = config.backup.retentionDays) {
  const cutoff = now.getTime() - retentionDays * 24 * 60 * 60 * 1000;
  const removed = [];
  for (const file of listBackupFiles(dir)) {
    const full = path.join(dir, file);
    try {
      const stat = fs.statSync(full);
      if (stat.mtimeMs < cutoff) {
        fs.rmSync(full, { force: true });
        removed.push(file);
      }
    } catch {
      // ficheiro removido entretanto; ignorar
    }
  }
  return removed;
}

function runBackup({ now = new Date() } = {}) {
  if (running) return Promise.reject(new Error('Já existe um backup em curso.'));
  running = true;
  return new Promise((resolve, reject) => {
    const dir = config.backup.dir;
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (err) {
      running = false;
      reject(new Error(`Não foi possível criar a pasta de backups (${dir}): ${err.message}`));
      return;
    }
    const filename = `sirabi-${stamp(now)}.surql`;
    const filePath = path.join(dir, filename);
    const args = [
      'export',
      '--endpoint', config.surreal.url,
      '--namespace', config.surreal.namespace,
      '--database', config.surreal.database,
      '--username', config.surreal.user,
      '--password', config.surreal.pass,
      filePath,
    ];
    const child = spawn(config.backup.surrealBin, args, { windowsHide: true });
    let stderr = '';
    let settled = false;
    const fail = (message) => {
      if (settled) return;
      settled = true;
      running = false;
      try { fs.rmSync(filePath, { force: true }); } catch { /* ignorar */ }
      reject(new Error(message));
    };
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('error', (err) => {
      fail(`Não foi possível executar o CLI do SurrealDB («${config.backup.surrealBin}»): ${err.message}`);
    });
    child.on('close', (code) => {
      if (settled) return;
      if (code !== 0) {
        fail(`surreal export terminou com código ${code}${stderr.trim() ? `: ${stderr.trim().slice(0, 300)}` : ''}`);
        return;
      }
      try {
        const stat = fs.statSync(filePath);
        const pruned = pruneOldBackups(now);
        settled = true;
        running = false;
        lastBackup = {
          file: filename,
          size_bytes: stat.size,
          created_at: now.toISOString(),
          pruned,
        };
        resolve(lastBackup);
      } catch (err) {
        fail(`Backup criado mas não foi possível confirmar o ficheiro: ${err.message}`);
      }
    });
  });
}

function startBackupScheduler() {
  if (!config.backup.enabled || timer) return;
  const runAndLog = () => {
    runBackup()
      .then((b) => console.log(`💾 Backup SIRABI criado: ${b.file} (${b.size_bytes} bytes) em ${config.backup.dir}`))
      .catch((err) => console.error('❌ Falha no backup agendado do SIRABI:', err.message));
  };
  timer = setInterval(runAndLog, Math.max(1, config.backup.intervalHours) * 60 * 60 * 1000);
  if (typeof timer.unref === 'function') timer.unref();
  if (config.backup.onStart) runAndLog();
  console.log(`💾 Backups agendados: a cada ${config.backup.intervalHours}h, retenção ${config.backup.retentionDays} dias, pasta ${config.backup.dir}`);
}

function stopBackupScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}

function getBackupStatus() {
  return {
    enabled: config.backup.enabled,
    on_start: config.backup.onStart,
    dir: config.backup.dir,
    interval_hours: config.backup.intervalHours,
    retention_days: config.backup.retentionDays,
    scheduled: Boolean(timer),
    last_backup: lastBackup,
  };
}

module.exports = {
  runBackup,
  pruneOldBackups,
  listBackupFiles,
  startBackupScheduler,
  stopBackupScheduler,
  getBackupStatus,
};
