const config = require('./config');

function isMailConfigured() {
  return Boolean(config.smtp.host);
}

function resetLink(token) {
  const base = String(config.frontendUrl || '').replace(/\/+$/, '');
  return `${base}/?reset_token=${encodeURIComponent(token)}`;
}

/**
 * Envia o email de reposição de palavra-passe por SMTP (nodemailer).
 * Só é chamado quando SMTP_HOST está configurado.
 */
async function sendPasswordResetEmail(to, token, fullName) {
  if (!isMailConfigured()) throw new Error('SMTP não configurado.');
  // Carregado apenas quando necessário para não exigir SMTP em desenvolvimento/testes.
  // eslint-disable-next-line global-require
  const nodemailer = require('nodemailer');
  const transport = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    ...(config.smtp.user ? { auth: { user: config.smtp.user, pass: config.smtp.pass } } : {}),
  });
  const link = resetLink(token);
  const minutes = config.resetTokenTtlMinutes;
  const safeName = String(fullName || '').replace(/[<>]/g, '');
  await transport.sendMail({
    from: config.smtp.from,
    to,
    subject: 'SIRABI — Reposição de palavra-passe',
    text: [
      `Olá ${safeName || ''},`,
      '',
      `Foi pedida a reposição da palavra-passe da sua conta SIRABI (${to}).`,
      `O código é válido durante ${minutes} minutos e só pode ser utilizado uma vez:`,
      '',
      link,
      '',
      'Se não pediu esta alteração, ignore este email e avise o administrador.',
      'Ações registadas em auditoria · SIRABI — República de Angola',
    ].join('\n'),
    html: `<p>Olá ${safeName || ''},</p>
<p>Foi pedida a reposição da palavra-passe da sua conta SIRABI (<strong>${to}</strong>).</p>
<p>O código é válido durante <strong>${minutes} minutos</strong> e só pode ser utilizado uma vez:</p>
<p><a href="${link}">Redefinir palavra-passe</a></p>
<p>Se não pediu esta alteração, ignore este email e avise o administrador.</p>
<p style="color:#64748b;font-size:12px">Ações registadas em auditoria · SIRABI — República de Angola</p>`,
  });
}

module.exports = { isMailConfigured, resetLink, sendPasswordResetEmail };
