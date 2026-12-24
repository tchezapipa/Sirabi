import { useCallback, useEffect, useState } from 'react';
import { api, buildQuery, downloadReport } from '../api';
import { useAuth } from '../auth';
import { SEX_OPTIONS, SITUATION_OPTIONS, formatDateTime } from '../constants';
import { errorMessage, fetchProvinces } from '../geo';
import type { GeoItem, ReportSummary } from '../types';
import { Alert, Empty, SectionCard, Spinner } from '../components/ui';

interface CitizenReportFilters {
  search: string;
  sex: string;
  documentary_situation: string;
  province: string;
  age_min: string;
  age_max: string;
  date_from: string;
  date_to: string;
}

const EMPTY_FILTERS: CitizenReportFilters = {
  search: '', sex: '', documentary_situation: '', province: '', age_min: '', age_max: '', date_from: '', date_to: '',
};

export function ReportsPage() {
  const { can } = useAuth();
  const canCitizensExport = can('citizen:export');
  const canReports = can('report:read');

  const [filters, setFilters] = useState<CitizenReportFilters>(EMPTY_FILTERS);
  const [provinces, setProvinces] = useState<GeoItem[]>([]);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchProvinces().then((l) => { if (alive) setProvinces(l); }).catch(() => { if (alive) setProvinces([]); });
    return () => { alive = false; };
  }, []);

  const loadSummary = useCallback(async () => {
    if (!canReports) return;
    try {
      setSummaryLoading(true);
      setError(null);
      const data = await api.get<{ success: boolean; summary: ReportSummary }>('/reports/summary');
      setSummary(data.summary);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSummaryLoading(false);
    }
  }, [canReports]);

  useEffect(() => {
    const timer = setTimeout(() => void loadSummary(), 0);
    return () => clearTimeout(timer);
  }, []);

  const exportCitizens = async (format: 'csv' | 'xls') => {
    setError(null);
    setDownloading(`citizens-${format}`);
    try {
      const query = buildQuery({
        format,
        search: filters.search.trim(),
        sex: filters.sex,
        documentary_situation: filters.documentary_situation,
        province: filters.province,
        age_min: filters.age_min,
        age_max: filters.age_max,
        date_from: filters.date_from,
        date_to: filters.date_to,
      });
      await downloadReport(`/reports/citizens${query}`, `sirabi-cidadaos.${format}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDownloading(null);
    }
  };

  const exportProcesses = async (format: 'csv' | 'xls') => {
    setError(null);
    setDownloading(`processes-${format}`);
    try {
      await downloadReport(`/reports/processes${buildQuery({ format })}`, `sirabi-processos.${format}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDownloading(null);
    }
  };

  const exportSummary = async (format: 'csv' | 'xls' | 'pdf') => {
    if (!canReports) return;
    setError(null);
    setDownloading(`summary-${format}`);
    try {
      await downloadReport(`/reports/summary?format=${format}`, `sirabi-resumo.${format}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDownloading(null);
    }
  };

  const maxProvince = summary ? Math.max(1, ...summary.by_province.map((p) => p.count)) : 1;

  return (
    <div className="stack">
      <div className="page-head no-print">
        <div>
          <h1>Relatórios</h1>
          <p>Exportação de dados em CSV (separador «;», UTF-8 com BOM, compatível com Excel) e Excel (SpreadsheetML .xls). O PDF é obtido pela impressão do relatório resumo no navegador (Imprimir → Guardar como PDF).</p>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {canCitizensExport && (
        <div className="no-print">
          <SectionCard title="Relatório de cidadãos" subtitle="Exporta os cidadãos que cumpram os filtros indicados (máximo 20 000 registos por exportação).">
            <div className="form-grid form-grid-3">
              <div className="field">
                <label>Pesquisar (nome, nº interno, telefone)</label>
                <input className="input" value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} />
              </div>
              <div className="field">
                <label>Sexo</label>
                <select className="select" value={filters.sex} onChange={(e) => setFilters((f) => ({ ...f, sex: e.target.value }))}>
                  <option value="">Todos</option>
                  {SEX_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Situação documental</label>
                <select className="select" value={filters.documentary_situation} onChange={(e) => setFilters((f) => ({ ...f, documentary_situation: e.target.value }))}>
                  <option value="">Todas</option>
                  {SITUATION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Província</label>
                <select className="select" value={filters.province} onChange={(e) => setFilters((f) => ({ ...f, province: e.target.value }))}>
                  <option value="">Todas</option>
                  {provinces.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Idade mínima</label>
                <input type="number" min={18} max={130} className="input" value={filters.age_min} onChange={(e) => setFilters((f) => ({ ...f, age_min: e.target.value }))} placeholder="18" />
              </div>
              <div className="field">
                <label>Idade máxima</label>
                <input type="number" min={18} max={130} className="input" value={filters.age_max} onChange={(e) => setFilters((f) => ({ ...f, age_max: e.target.value }))} placeholder="130" />
              </div>
              <div className="field">
                <label>Registados desde</label>
                <input type="date" className="input" value={filters.date_from} onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value }))} />
              </div>
              <div className="field">
                <label>Registados até</label>
                <input type="date" className="input" value={filters.date_to} onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value }))} />
              </div>
              <div className="field">
                <label>&nbsp;</label>
                <button type="button" className="btn btn-ghost" onClick={() => setFilters(EMPTY_FILTERS)}>Limpar filtros</button>
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-primary" onClick={() => void exportCitizens('csv')} disabled={downloading !== null}>
                {downloading === 'citizens-csv' ? 'A exportar...' : '⬇ Exportar CSV'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => void exportCitizens('xls')} disabled={downloading !== null}>
                {downloading === 'citizens-xls' ? 'A exportar...' : '⬇ Exportar Excel (.xls)'}
              </button>
            </div>
            <p className="muted small mt-8">
              Colunas: Nº Interno, Nome Completo, Sexo, Data de Nascimento, Idade, Estado Civil, Situação Documental, Telefone, Província, Município, Comuna, Bairro, Profissão, Vulnerável, Possível Duplicado, Data de Registo, Registado por, Nome do Pai, Nome da Mãe, Endereço. Datas em DD/MM/AAAA.
            </p>
          </SectionCard>
        </div>
      )}

      {canReports && (
        <div className="no-print">
          <SectionCard title="Relatório de processos de BI" subtitle="Lista de todos os processos com estado, datas e responsáveis.">
            <div className="form-actions" style={{ marginTop: 0 }}>
              <button type="button" className="btn btn-primary" onClick={() => void exportProcesses('csv')} disabled={downloading !== null}>
                {downloading === 'processes-csv' ? 'A exportar...' : '⬇ Exportar CSV'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => void exportProcesses('xls')} disabled={downloading !== null}>
                {downloading === 'processes-xls' ? 'A exportar...' : '⬇ Exportar Excel (.xls)'}
              </button>
            </div>
          </SectionCard>
        </div>
      )}

      {canReports && (
        <SectionCard
          title="Relatório resumo (PDF via impressão)"
          subtitle="Use «Imprimir / Guardar PDF» para gerar o PDF através da impressão do navegador (não é gerado um ficheiro PDF no servidor)."
          actions={(
            <div className="row no-print">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadSummary()} disabled={summaryLoading}>↻ Atualizar</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void exportSummary('pdf')} disabled={!summary}>🖨 Imprimir / Guardar PDF</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void exportSummary('csv')} disabled={downloading !== null || !summary}>⬇ CSV</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void exportSummary('xls')} disabled={downloading !== null || !summary}>⬇ XLS</button>
            </div>
          )}
        >
          {summaryLoading && !summary ? (
            <Spinner label="A carregar resumo..." />
          ) : !summary ? (
            <Empty>Resumo indisponível.</Empty>
          ) : (
            <div className="report-print">
              <div className="rp-head">
                <div>
                  <div className="rp-title">SIRABI — Relatório Resumo</div>
                  <div style={{ fontSize: 13, color: '#334155' }}>
                    Sistema de Registo e Acompanhamento de Adultos sem Bilhete de Identidade · Angola
                  </div>
                </div>
                <div className="rp-meta">
                  Gerado em<br /><strong>{formatDateTime(summary.generated_at)}</strong>
                </div>
              </div>

              <div className="rp-grid">
                <div className="rp-box"><span>Cidadãos registados</span><strong>{summary.total_citizens}</strong></div>
                <div className="rp-box"><span>Processos de BI</span><strong>{summary.total_processes}</strong></div>
                <div className="rp-box"><span>Províncias com registos</span><strong>{summary.by_province.length}</strong></div>
              </div>

              <div className="rp-cols">
                <div>
                  <h3>Distribuição por província</h3>
                  {summary.by_province.length === 0 ? (
                    <p style={{ fontSize: 12 }}>Sem registos.</p>
                  ) : (
                    <>
                      <table>
                        <thead><tr><th>Província</th><th className="right">Cidadãos</th><th style={{ width: '35%' }}>Percentagem</th></tr></thead>
                        <tbody>
                          {summary.by_province.map((p) => (
                            <tr key={p.name}>
                              <td>{p.name}</td>
                              <td className="right">{p.count}</td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <div style={{ height: 8, background: '#eab308', width: `${Math.round((p.count / maxProvince) * 100)}%`, minWidth: 2, borderRadius: 4 }} />
                                  <span style={{ fontSize: 11, color: '#475569' }}>{summary.total_citizens ? Math.round((p.count / summary.total_citizens) * 100) : 0}%</span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}
                </div>
                <div>
                  <h3>Processos por estado</h3>
                  <table>
                    <thead><tr><th>Estado</th><th className="right">Processos</th></tr></thead>
                    <tbody>
                      {summary.by_status.length === 0 ? (
                        <tr><td colSpan={2}>Sem processos.</td></tr>
                      ) : summary.by_status.map((s) => (
                        <tr key={s.code}><td>{s.label}</td><td className="right">{s.count}</td></tr>
                      ))}
                    </tbody>
                  </table>

                  <h3 style={{ marginTop: 18 }}>Cidadãos por situação documental</h3>
                  <table>
                    <thead><tr><th>Situação</th><th className="right">Cidadãos</th></tr></thead>
                    <tbody>
                      {summary.by_situation.length === 0 ? (
                        <tr><td colSpan={2}>Sem cidadãos.</td></tr>
                      ) : summary.by_situation.map((s) => (
                        <tr key={s.code}><td>{s.label}</td><td className="right">{s.count}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rp-foot">
                Documento gerado pelo SIRABI a partir dos dados reais em SurrealDB. Indicadores calculados no momento da geração.
                As contagens refletem todos os registos existentes na base de dados (não apenas os filtros das exportações).
              </div>
            </div>
          )}
        </SectionCard>
      )}
    </div>
  );
}