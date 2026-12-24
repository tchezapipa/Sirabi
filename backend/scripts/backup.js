/**
 * Execução manual de backup: npm run backup
 * Usa a configuração de backend/.env (BACKUP_DIR, SURREAL_*, etc.).
 */
const { runBackup } = require('../src/backup');

runBackup()
  .then((result) => {
    console.log(`✅ Backup criado: ${result.file} (${result.size_bytes} bytes)`);
    if (result.pruned.length > 0) console.log(`   Backups antigos removidos: ${result.pruned.join(', ')}`);
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Falha no backup:', err && err.message ? err.message : err);
    process.exit(1);
  });
