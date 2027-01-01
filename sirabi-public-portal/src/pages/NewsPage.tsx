import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage, getNews } from '../api';
import type { NewsItem } from '../types';
import { formatDate } from '../format';
import { Alert, LoadingBlock, PageHeader } from '../components/ui';

export default function NewsPage() {
  const [news, setNews] = useState<NewsItem[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<NewsItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setNews(await getNews(20));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <PageHeader
        eyebrow="Comunicação"
        title="Notícias e informação"
        description="Comunicados, orientações práticas e novidades sobre o SIRABI e o atendimento ao cidadão."
      />

      <section className="container-page py-12 sm:py-16">
        {loading && <LoadingBlock label="A carregar notícias..." />}

        {!loading && error && (
          <div className="space-y-4">
            <Alert type="error">{error}</Alert>
            <button type="button" className="btn btn-outline" onClick={() => void load()}>Tentar novamente</button>
          </div>
        )}

        {!loading && !error && news && selected && (
          <article className="mx-auto max-w-3xl">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setSelected(null)}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M19 12H5m6 6-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Voltar às notícias
            </button>
            <div className="card mt-5 p-6 sm:p-10">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="badge bg-brand-50 text-brand-800">{selected.category}</span>
                <time dateTime={selected.published_at || undefined}>{formatDate(selected.published_at)}</time>
              </div>
              <h2 className="mt-4 text-2xl font-extrabold leading-tight sm:text-3xl">{selected.title}</h2>
              <p className="mt-3 text-base font-medium leading-relaxed text-slate-600">{selected.summary}</p>
              <div className="mt-6 space-y-4 border-t border-slate-100 pt-6 text-sm leading-relaxed text-slate-700 sm:text-base">
                {selected.body
                  .split(/\n+/)
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
              </div>
            </div>
          </article>
        )}

        {!loading && !error && news && !selected && news.length === 0 && (
          <div className="card p-8 text-center">
            <h2 className="text-lg font-bold">Ainda não existem notícias publicadas</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              Volte a consultar esta página em breve para acompanhar as novidades do SIRABI.
            </p>
          </div>
        )}

        {!loading && !error && news && !selected && news.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {news.map((item) => (
              <article key={item.id} className="card flex flex-col p-6">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="badge bg-brand-50 text-brand-800">{item.category}</span>
                  <time dateTime={item.published_at || undefined}>{formatDate(item.published_at)}</time>
                </div>
                <h2 className="mt-3 text-lg font-bold leading-snug">{item.title}</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{item.summary}</p>
                <button
                  type="button"
                  className="mt-5 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-brand-700 hover:text-brand-900 hover:underline"
                  onClick={() => {
                    setSelected(item);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Ler notícia
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
