import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCenters, getErrorMessage, getProvinces } from '../api';
import type { Center, Province } from '../types';
import { Alert, LoadingBlock, PageHeader } from '../components/ui';

export default function CentersPage() {
  const [centers, setCenters] = useState<Center[] | null>(null);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [provinceFilter, setProvinceFilter] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [centerList, provinceList] = await Promise.all([getCenters(), getProvinces()]);
      setCenters(centerList);
      setProvinces(provinceList);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!centers) return [];
    if (!provinceFilter) return centers;
    return centers.filter((c) => c.province_id === provinceFilter);
  }, [centers, provinceFilter]);

  return (
    <>
      <PageHeader
        eyebrow="Atendimento"
        title="Centros de atendimento"
        description="Consulte os centros disponíveis, a localização e os horários de funcionamento. Confirme sempre a informação antes de se deslocar."
      />

      <section className="container-page py-12 sm:py-16">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full max-w-xs">
            <label htmlFor="province-filter" className="label">Filtrar por província</label>
            <select
              id="province-filter"
              className="input"
              value={provinceFilter}
              onChange={(event) => setProvinceFilter(event.target.value)}
              disabled={loading || Boolean(error)}
            >
              <option value="">Todas as províncias</option>
              {provinces.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          {!loading && !error && centers && (
            <p className="text-sm text-slate-500">
              {filtered.length} {filtered.length === 1 ? 'centro encontrado' : 'centros encontrados'}
            </p>
          )}
        </div>

        {loading && <LoadingBlock label="A carregar centros de atendimento..." />}

        {!loading && error && (
          <div className="space-y-4">
            <Alert type="error">{error}</Alert>
            <button type="button" className="btn btn-outline" onClick={() => void load()}>Tentar novamente</button>
          </div>
        )}

        {!loading && !error && centers && filtered.length === 0 && (
          <div className="card p-8 text-center">
            <h2 className="text-lg font-bold">Nenhum centro disponível</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              {provinceFilter
                ? 'Não existe um centro registado nesta província neste momento. Selecione outra província ou consulte novamente mais tarde.'
                : 'Ainda não existem centros publicados. Consulte novamente dentro de alguns dias.'}
            </p>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2">
            {filtered.map((center) => (
              <article key={center.id} className="card p-6">
                <h2 className="text-lg font-bold leading-snug">{center.name}</h2>
                {(center.province || center.municipality) && (
                  <p className="mt-1 text-sm font-medium text-brand-700">
                    {[center.province, center.municipality].filter(Boolean).join(' · ')}
                  </p>
                )}
                <dl className="mt-4 space-y-2.5 text-sm text-slate-600">
                  {center.address && (
                    <div className="flex gap-2.5">
                      <dt className="sr-only">Endereço</dt>
                      <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <dd>{center.address}</dd>
                    </div>
                  )}
                  {center.opening_hours && (
                    <div className="flex gap-2.5">
                      <dt className="sr-only">Horário</dt>
                      <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <dd>{center.opening_hours}</dd>
                    </div>
                  )}
                  {center.phone_contact && (
                    <div className="flex gap-2.5">
                      <dt className="sr-only">Telefone</dt>
                      <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M4 5c0 8.3 6.7 15 15 15l2-3.5-4.2-2-1.8 2a12 12 0 0 1-7.5-7.5l2-1.8-2-4.2L4 5Z" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <dd>
                        <a className="font-medium text-brand-700 hover:underline" href={`tel:${center.phone_contact.replace(/[^+\d]/g, '')}`}>
                          {center.phone_contact}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
                {center.notes && (
                  <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">{center.notes}</p>
                )}
              </article>
            ))}
          </div>
        )}

        <div className="mt-10">
          <Alert type="info">
            <strong>Antes de se deslocar:</strong> confirme o horário e a localização do centro. O atendimento pode exigir
            orientação prévia obtida através do portal ou dos canais oficiais.
          </Alert>
        </div>
      </section>
    </>
  );
}
