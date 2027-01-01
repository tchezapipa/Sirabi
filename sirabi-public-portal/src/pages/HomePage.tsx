import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getNews, getStatistics } from '../api';
import type { NewsItem, Statistics } from '../types';
import { formatDate, formatNumber } from '../format';
import { Alert, Spinner } from '../components/ui';

const STAT_ITEMS: Array<{ key: keyof Statistics; label: string; icon: string }> = [
  { key: 'provinces_total', label: 'Províncias ativas', icon: 'M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z' },
  { key: 'municipalities_total', label: 'Municípios ativos', icon: 'M4 21V8l8-5 8 5v13M9 21v-6h6v6M4 21h16' },
  { key: 'citizens_registered', label: 'Cidadãos registados', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' },
  { key: 'processes_total', label: 'Processos acompanhados', icon: 'M9 5h6m-7 2h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm1 7h6m-6 4h4' },
];

export default function HomePage() {
  const [stats, setStats] = useState<Statistics | null>(null);
  const [statsUnavailable, setStatsUnavailable] = useState(false);
  const [news, setNews] = useState<NewsItem[] | null>(null);
  const [newsUnavailable, setNewsUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    getStatistics()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch(() => {
        if (active) setStatsUnavailable(true);
      });
    getNews(3)
      .then((items) => {
        if (active) setNews(items);
      })
      .catch(() => {
        if (active) setNewsUnavailable(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-900 text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(1000px circle at 88% -15%, rgba(245,158,11,0.30), transparent 55%), radial-gradient(800px circle at -5% 110%, rgba(53,101,170,0.65), transparent 60%)',
          }}
          aria-hidden="true"
        />
        <div className="container-page relative grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-gold-300/40 bg-gold-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-gold-200">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-300" aria-hidden="true" />
              Portal Público SIRABI
            </p>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              O primeiro passo para o seu <span className="text-gold-300">Bilhete de Identidade</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-brand-100/90 sm:text-lg">
              Submeta o seu pré-registo de forma gratuita e segura, receba uma referência de acompanhamento e consulte o
              estado do pedido sem deslocações desnecessárias.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/pre-registo" className="btn btn-gold px-6 py-3 text-base">
                Iniciar pré-registo
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
              <Link to="/acompanhar" className="btn btn-outline-light px-6 py-3 text-base">
                Acompanhar pedido
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-brand-100/85">
              {['Gratuito', 'Acesso livre', 'Dados protegidos'].map((item) => (
                <li key={item} className="inline-flex items-center gap-2">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 text-gold-300" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <aside className="card border-white/10 bg-white/10 p-6 text-white shadow-soft backdrop-blur sm:p-7" aria-label="Como funciona">
            <h2 className="text-lg font-bold text-white">Como funciona</h2>
            <ol className="mt-5 space-y-5">
              {[
                { n: '1', title: 'Submeta o pré-registo', text: 'Preencha os seus dados essenciais, de residência e a situação documental.' },
                { n: '2', title: 'Guarde a sua referência', text: 'Receberá uma referência única e aleatória (ex.: SIR-…). Não contém dados pessoais.' },
                { n: '3', title: 'Acompanhe o estado', text: 'Consulte o andamento com a referência e o número de telefone indicado.' },
              ].map((step) => (
                <li key={step.n} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold-400 text-sm font-bold text-brand-950">
                    {step.n}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{step.title}</h3>
                    <p className="mt-0.5 text-sm leading-relaxed text-brand-100/85">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-6 border-t border-white/15 pt-4 text-xs leading-relaxed text-brand-100/75">
              O pré-registo não aprova automaticamente o pedido. A validação de identidade e a decisão final são feitas pelos
              serviços competentes, em atendimento presencial.
            </p>
          </aside>
        </div>
      </section>

      {/* Aviso */}
      <section className="border-b border-gold-200 bg-gold-50">
        <div className="container-page flex flex-col gap-2 py-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:gap-4">
          <svg viewBox="0 0 24 24" className="hidden h-5 w-5 shrink-0 text-amber-600 sm:block" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 9v4m0 4h.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p>
            <strong>Importante:</strong> o pré-registo é gratuito e não substitui o atendimento presencial. O SIRABI nunca
            solicita pagamentos através deste portal.
          </p>
        </div>
      </section>

      {/* Estatísticas */}
      <section className="container-page py-12 sm:py-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Indicadores</p>
            <h2 className="mt-1 text-2xl font-bold sm:text-3xl">O SIRABI em números</h2>
          </div>
          {stats && (
            <p className="text-xs text-slate-500">Atualizado em {formatDate(stats.generated_at)}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {STAT_ITEMS.map((item) => (
            <div key={item.key} className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{item.label}</p>
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-brand-500" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d={item.icon} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-brand-900">
                {stats ? formatNumber(stats[item.key] as number) : statsUnavailable ? '—' : <Spinner className="h-6 w-6 text-brand-400" />}
              </p>
            </div>
          ))}
        </div>
        {statsUnavailable && (
          <p className="mt-3 text-xs text-slate-500">As estatísticas não estão disponíveis de momento. Tente novamente mais tarde.</p>
        )}
      </section>

      {/* Serviços */}
      <section className="bg-white py-14 sm:py-20">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Serviços</p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">O que pode fazer neste portal</h2>
            <p className="mt-3 text-slate-600">
              Ferramentas simples para dar início ao seu processo e manter o acompanhamento em dia.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                to: '/pre-registo',
                title: 'Pré-registo',
                text: 'Submeta os seus dados essenciais e receba uma referência única para acompanhamento. Destinado a adultos (18 anos ou mais).',
                action: 'Submeter pré-registo',
              },
              {
                to: '/acompanhar',
                title: 'Acompanhamento',
                text: 'Consulte o estado do seu pré-registo usando a referência recebida e o número de telefone indicado na submissão.',
                action: 'Consultar estado',
              },
              {
                to: '/centros',
                title: 'Centros de atendimento',
                text: 'Conheça os centros de atendimento disponíveis, horários e localização antes de se deslocar.',
                action: 'Ver centros',
              },
            ].map((service) => (
              <div key={service.to} className="card flex flex-col p-6 transition hover:-translate-y-0.5 hover:shadow-soft">
                <h3 className="text-lg font-bold">{service.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{service.text}</p>
                <Link to={service.to} className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-900 hover:underline">
                  {service.action}
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Passos */}
      <section className="container-page py-14 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Passo a passo</p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Um processo simples e transparente</h2>
        </div>
        <ol className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            { n: '01', title: 'Submissão', text: 'Preencha o formulário de pré-registo com dados verdadeiros e um contacto telefónico válido.' },
            { n: '02', title: 'Referência', text: 'Guarde a referência apresentada no ecrã. Não partilhe a referência nem o telefone com terceiros.' },
            { n: '03', title: 'Análise', text: 'Os serviços competentes analisam a submissão. O estado pode ser acompanhado no portal.' },
            { n: '04', title: 'Atendimento', text: 'Quando o estado indicar encaminhamento, dirija-se ao centro indicado com os documentos necessários.' },
          ].map((step) => (
            <li key={step.n} className="card relative p-6">
              <span className="text-3xl font-extrabold text-brand-100">{step.n}</span>
              <h3 className="mt-2 text-base font-bold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Notícias */}
      <section className="bg-white py-14 sm:py-20">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Informação</p>
              <h2 className="mt-1 text-2xl font-bold sm:text-3xl">Últimas notícias</h2>
            </div>
            <Link to="/noticias" className="text-sm font-semibold text-brand-700 hover:underline">
              Ver todas as notícias
            </Link>
          </div>

          <div className="mt-8">
            {news === null && !newsUnavailable && (
              <div className="flex items-center gap-3 text-sm text-slate-500">
                <Spinner />
                A carregar notícias...
              </div>
            )}
            {newsUnavailable && (
              <Alert type="warning">Não foi possível carregar as notícias de momento. Tente novamente mais tarde.</Alert>
            )}
            {news && news.length === 0 && !newsUnavailable && (
              <p className="text-sm text-slate-500">Ainda não existem notícias publicadas.</p>
            )}
            {news && news.length > 0 && (
              <div className="grid gap-6 md:grid-cols-3">
                {news.map((item) => (
                  <article key={item.id} className="card flex flex-col p-6">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="badge bg-brand-50 text-brand-800">{item.category}</span>
                      <span>{formatDate(item.published_at)}</span>
                    </div>
                    <h3 className="mt-3 text-base font-bold leading-snug">{item.title}</h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{item.summary}</p>
                    <Link to="/noticias" className="mt-4 text-sm font-semibold text-brand-700 hover:underline">
                      Ler mais
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-brand-800 py-12 text-white sm:py-16">
        <div className="container-page flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold text-white">Pronto para iniciar o seu pré-registo?</h2>
            <p className="mt-2 max-w-2xl text-sm text-brand-100/85">
              Leva apenas alguns minutos. Tenha consigo os seus dados pessoais e o número de telefone que utiliza habitualmente.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/pre-registo" className="btn btn-gold px-6 py-3">Submeter pré-registo</Link>
            <Link to="/centros" className="btn btn-outline-light px-6 py-3">Ver centros</Link>
          </div>
        </div>
      </section>
    </>
  );
}
