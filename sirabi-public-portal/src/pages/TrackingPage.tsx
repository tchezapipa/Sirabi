import { FormEvent, useState } from 'react';
import { ApiError, getErrorMessage, getTracking, verifyTracking } from '../api';
import type { PublicPreRegistration } from '../types';
import { formatDateTime, isValidPhone } from '../format';
import { Alert, PageHeader, Spinner, StatusBadge } from '../components/ui';

export default function TrackingPage() {
  const [reference, setReference] = useState('');
  const [phone, setPhone] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ reference?: string; phone?: string }>({});
  const [formError, setFormError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [stage, setStage] = useState<'verify' | 'result'>('verify');
  const [verifiedReference, setVerifiedReference] = useState('');
  const [token, setToken] = useState('');
  const [expiresIn, setExpiresIn] = useState(0);
  const [data, setData] = useState<PublicPreRegistration | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState('');

  async function handleVerify(event: FormEvent) {
    event.preventDefault();
    if (verifying) return;
    setFormError('');
    setRefreshError('');

    const ref = reference.trim().toUpperCase();
    const phoneValue = phone.trim();
    const errors: { reference?: string; phone?: string } = {};
    if (!/^SIR-[A-F0-9]{16}$/.test(ref)) {
      errors.reference = 'Indique a referência no formato SIR- seguido de 16 caracteres (ex.: SIR-1A2B3C4D5E6F7A8B).';
    }
    if (!phoneValue) errors.phone = 'Indique o número de telefone usado no pré-registo.';
    else if (!isValidPhone(phoneValue)) errors.phone = 'Telefone inválido. Use 9 dígitos (ex.: 923456789) ou +244923456789.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setVerifying(true);
    try {
      const result = await verifyTracking(ref, phoneValue);
      setVerifiedReference(result.pre_registration.reference);
      setToken(result.tracking_token);
      setExpiresIn(result.expires_in);
      setData(result.pre_registration);
      setStage('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setVerifying(false);
    }
  }

  async function handleRefresh() {
    if (refreshing || !data) return;
    setRefreshing(true);
    setRefreshError('');
    try {
      const result = await getTracking(verifiedReference, token);
      setData(result.pre_registration);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setStage('verify');
        setToken('');
        setData(null);
        setReference(verifiedReference);
        setPhone('');
        setFormError('A sessão de consulta expirou. Introduza novamente a referência e o número de telefone para continuar.');
      } else {
        setRefreshError(getErrorMessage(err));
      }
    } finally {
      setRefreshing(false);
    }
  }

  function resetToVerify() {
    setStage('verify');
    setToken('');
    setData(null);
    setRefreshError('');
    setFormError('');
  }

  return (
    <>
      <PageHeader
        eyebrow="Acompanhamento"
        title="Consultar o estado do pré-registo"
        description="Por segurança, a consulta exige a referência recebida e o número de telefone indicado na submissão. Nenhum dado pessoal é apresentado nesta página."
      />

      <section className="container-page grid gap-8 py-12 sm:py-16 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          {stage === 'verify' && (
            <div className="card p-6 sm:p-8">
              <h2 className="text-xl font-bold">Verificação de acompanhamento</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Introduza os dados exatamente como foram indicados no pré-registo. A referência não distingue maiúsculas de
                minúsculas.
              </p>

              {formError && (
                <div className="mt-5">
                  <Alert type="error">{formError}</Alert>
                </div>
              )}

              <form className="mt-6 space-y-5" onSubmit={handleVerify} noValidate>
                <div>
                  <label htmlFor="tracking-reference" className="label">Referência de acompanhamento</label>
                  <input
                    id="tracking-reference"
                    name="reference"
                    type="text"
                    className="input font-mono uppercase tracking-wide"
                    placeholder="SIR-1A2B3C4D5E6F7A8B"
                    value={reference}
                    onChange={(event) => setReference(event.target.value.toUpperCase().slice(0, 20))}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={20}
                    aria-invalid={Boolean(fieldErrors.reference)}
                    aria-describedby={fieldErrors.reference ? 'tracking-reference-error' : 'tracking-reference-hint'}
                    required
                  />
                  {fieldErrors.reference ? (
                    <p id="tracking-reference-error" className="field-error">{fieldErrors.reference}</p>
                  ) : (
                    <p id="tracking-reference-hint" className="field-hint">Exemplo de formato: SIR-1A2B3C4D5E6F7A8B</p>
                  )}
                </div>

                <div>
                  <label htmlFor="tracking-phone" className="label">Número de telefone indicado no pré-registo</label>
                  <input
                    id="tracking-phone"
                    name="phone_contact"
                    type="tel"
                    className="input"
                    placeholder="923456789"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    autoComplete="tel"
                    inputMode="tel"
                    maxLength={30}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={fieldErrors.phone ? 'tracking-phone-error' : 'tracking-phone-hint'}
                    required
                  />
                  {fieldErrors.phone ? (
                    <p id="tracking-phone-error" className="field-error">{fieldErrors.phone}</p>
                  ) : (
                    <p id="tracking-phone-hint" className="field-hint">Pode indicar com ou sem o indicativo +244.</p>
                  )}
                </div>

                <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={verifying}>
                  {verifying && <Spinner className="h-4 w-4" />}
                  {verifying ? 'A verificar...' : 'Consultar estado'}
                </button>
              </form>
            </div>
          )}

          {stage === 'result' && data && (
            <div className="card p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pré-registo</p>
                  <p className="mt-1 break-all font-mono text-xl font-bold tracking-wide text-brand-950 sm:text-2xl">
                    {data.reference}
                  </p>
                </div>
                <StatusBadge status={data.status} label={data.status_label} />
              </div>

              <dl className="mt-6 grid gap-4 border-y border-slate-100 py-5 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Província</dt>
                  <dd className="mt-1 font-medium text-slate-800">{data.province || 'Não indicada'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Submetido em</dt>
                  <dd className="mt-1 font-medium text-slate-800">{formatDateTime(data.submitted_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Última atualização</dt>
                  <dd className="mt-1 font-medium text-slate-800">{formatDateTime(data.updated_at)}</dd>
                </div>
              </dl>

              <h3 className="mt-6 text-base font-bold">Histórico de estados</h3>
              {data.timeline.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Sem eventos registados.</p>
              ) : (
                <ol className="mt-4 space-y-4">
                  {data.timeline.map((event, index) => {
                    const isLast = index === data.timeline.length - 1;
                    return (
                      <li key={`${event.status}-${event.created_at}-${index}`} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <span
                            className={`mt-1 h-2.5 w-2.5 rounded-full ${isLast ? 'bg-gold-500 ring-4 ring-gold-100' : 'bg-brand-300'}`}
                            aria-hidden="true"
                          />
                          {!isLast && <span className="mt-1 h-full w-px flex-1 bg-slate-200" aria-hidden="true" />}
                        </div>
                        <div className="pb-1">
                          <p className="text-sm font-semibold text-brand-900">{event.status_label}</p>
                          <p className="text-xs text-slate-500">{formatDateTime(event.created_at)}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}

              {refreshError && (
                <div className="mt-5">
                  <Alert type="error">{refreshError}</Alert>
                </div>
              )}

              <div className="mt-7 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row">
                <button type="button" className="btn btn-primary" onClick={() => void handleRefresh()} disabled={refreshing}>
                  {refreshing && <Spinner className="h-4 w-4" />}
                  {refreshing ? 'A atualizar...' : 'Atualizar estado'}
                </button>
                <button type="button" className="btn btn-outline" onClick={resetToVerify}>
                  Nova consulta
                </button>
              </div>

              <p className="mt-4 text-xs text-slate-500">
                Por segurança, esta sessão de consulta é temporária
                {expiresIn > 0 ? ` (cerca de ${Math.round(expiresIn / 60)} minutos)` : ''}. Após expirar, será necessário
                verificar novamente a referência e o telefone.
              </p>
            </div>
          )}
        </div>

        <aside className="space-y-5">
          <div className="card p-6">
            <h2 className="text-base font-bold">Onde encontro a minha referência?</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              A referência é apresentada no ecrã de confirmação imediatamente após a submissão do pré-registo. Tem o formato
              <span className="font-mono font-semibold text-brand-900"> SIR-</span> seguido de 16 caracteres.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Se não guardou a referência, não é possível recuperá-la através do portal. Contacte os serviços de atendimento.
            </p>
          </div>
          <Alert type="warning">
            <strong>Proteja o seu pedido:</strong> nunca partilhe a sua referência nem o número de telefone com terceiros. O
            SIRABI nunca solicita esses dados por telefone ou mensagem não solicitada.
          </Alert>
          <Alert type="info">
            O estado apresentado reflete apenas a informação pública do pré-registo (estado, província e datas). Não são
            mostrados nomes, telefones, moradas ou notas internas.
          </Alert>
        </aside>
      </section>
    </>
  );
}
