import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import {
  AGE_GROUP_LABELS,
  PROCESS_STATUS_OPTIONS,
  SEX_LABELS,
  SITUATION_OPTIONS,
  formatDate,
  formatDateTime,
  formatMonthLabel,
  labelOf,
  SITUATION_LABELS,
} from '../constants';
import { errorMessage } from '../geo';
import type { Citizen, DashboardStats } from '../types';
import { Alert, Empty, SectionCard, Spinner } from '../components/ui';

function BarList({ items, alt = false }: { items: { label: string; value: number }[]; alt?: boolean }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (items.length === 0) return <Empty>Sem dados.</Empty>;
  return (
    <div className="bar-list">
      {items.map((item) => (
        <div className="bar-row" key={item.label}>
          <span className="bar-label" title={item.label}>{item.label}</span>
          <div className="bar-track">
            <div className={`bar-fill ${alt ? 'alt' : ''}`} style={{ width: `${Math.round((item.value / max) * 100)}%` }} />
          </div>
          <span className="bar-value">{item.value}</span>
        </div>
      ))}
    </div>
  );
}

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.get<{ success: boolean; stats: DashboardStats }>('/dashboard/stats');
      setStats(data.stats);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  if (loading && !stats) return <Spinner label="A carregar painel estatístico..." />;
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!stats) return <Empty>Sem estatísticas disponíveis.</Empty>;

  const sexItems = Object.entries(stats.by_sex).map(([code, value]) => ({ label: SEX_LABELS[code] || code, value }));
  const ageItems = Object.entries(stats.by_age_group).map(([code, value]) => ({ label: AGE_GROUP_LABELS[code] || code, value }));
  const situationItems = SITUATION_OPTIONS.map((o) => ({ label: o.label, value: stats.by_situation[o.value] || 0 }));
  const statusItems = PROCESS_STATUS_OPTIONS.map((o) => ({ label: o.label, value: stats.by_process_status[o.value] || 0 }));
  const provinceItems = stats.by_province.map((p) => ({ label: p.name, value: p.count }));
  const monthlyMax = Math.max(1, ...stats.recent_registrations.map((m) => m.count));
  const biPercent = stats.total_citizens > 0 ? Math.round((stats.citizens_with_bi / stats.total_citizens) * 100) : 0;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Painel estatístico</h1>
          <p>Indicadores em tempo real sobre cidadãos adultos sem Bilhete de Identidade e respetivos processos de regularização.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => void load()} disabled={loading}>
          {loading ? 'A atualizar...' : '↻ Atualizar'}
        </button>
      </div>

      <div className="grid grid-4">
        <div className="card stat-card">
          <span className="stat-label">Cidadãos registados</span>
          <span className="stat-value">{stats.total_citizens}</span>
          <span className="stat-hint">Adultos com 18 anos ou mais</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label">Com BI obtido</span>
          <span className="stat-value stat-good">{stats.citizens_with_bi}</span>
          <span className="stat-hint">{biPercent}% do total registado</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label">Sem BI</span>
          <span className="stat-value stat-warn">{stats.citizens_without_bi}</span>
          <span className="stat-hint">Requerem acompanhamento documental</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label">Processos ativos</span>
          <span className="stat-value">{stats.active_processes}</span>
          <span className="stat-hint">{stats.processes_total} processos no total · {stats.completed_processes} concluídos</span>
        </div>
      </div>

      <div className="grid grid-2">
        <SectionCard title="Distribuição por província" subtitle="Localização atual dos cidadãos registados">
          <BarList items={provinceItems} />
        </SectionCard>
        <SectionCard title="Estado dos processos de BI" subtitle="Processos por estado (8 estados possíveis)">
          <BarList items={statusItems} alt />
        </SectionCard>
      </div>

      <div className="grid grid-3">
        <SectionCard title="Sexo">
          <BarList items={sexItems} />
        </SectionCard>
        <SectionCard title="Grupo etário">
          <BarList items={ageItems} alt />
        </SectionCard>
        <SectionCard title="Situação documental">
          <BarList items={situationItems} />
        </SectionCard>
      </div>

      <div className="grid grid-2">
        <SectionCard title="Registos nos últimos 6 meses" subtitle="Evolução mensal dos novos registos">
          <div className="cols-chart">
            {stats.recent_registrations.map((m) => (
              <div className="col-item" key={m.month} title={`${formatMonthLabel(m.month)}: ${m.count}`}>
                <span className="col-value">{m.count}</span>
                <div className="col-bar" style={{ height: `${Math.max(3, Math.round((m.count / monthlyMax) * 115))}px` }} />
                <span className="col-label">{formatMonthLabel(m.month)}</span>
              </div>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="Indicadores-chave">
          <div className="mini-grid">
            <div className="mini-box"><strong>{stats.vulnerability_count}</strong><span>Em situação de vulnerabilidade</span></div>
            <div className="mini-box"><strong>{stats.processes_total}</strong><span>Processos criados</span></div>
            <div className="mini-box"><strong>{stats.pending_processes}</strong><span>Processos em aberto</span></div>
            <div className="mini-box"><strong>{biPercent}%</strong><span>Taxa de BI obtido</span></div>
          </div>
          <p className="muted small mt-12">
            Indicadores calculados diretamente sobre os registos existentes na base de dados SurrealDB.
            Gerado em {formatDateTime(stats.generated_at)}.
          </p>
        </SectionCard>
      </div>

      <SectionCard title="Registos recentes" subtitle="Últimos 5 cidadãos registados">
        {stats.recent_citizens.length === 0 ? (
          <Empty>Ainda não existem cidadãos registados.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Nº Interno</th>
                  <th>Nome completo</th>
                  <th>Sexo</th>
                  <th>Idade</th>
                  <th>Situação documental</th>
                  <th>Província</th>
                  <th>Data de registo</th>
                </tr>
              </thead>
              <tbody>
                {stats.recent_citizens.map((c: Citizen) => (
                  <tr key={c.id}>
                    <td className="mono">{c.internal_id}</td>
                    <td className="strong">{c.full_name}</td>
                    <td>{labelOf(SEX_LABELS, c.sex)}</td>
                    <td>{c.calculated_age ?? '—'}</td>
                    <td>{labelOf(SITUATION_LABELS, c.documentary_situation)}</td>
                    <td>{c.current_province || '—'}</td>
                    <td>{formatDate(c.registration_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted small mt-12">
          Estados possíveis: {PROCESS_STATUS_OPTIONS.map((o) => o.label).join(' · ')}. Última atualização: {formatDateTime(stats.generated_at)}.
        </p>
      </SectionCard>
    </div>
  );
}
