import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="container-page flex flex-col items-center py-24 text-center">
      <p className="text-6xl font-extrabold text-brand-200">404</p>
      <h1 className="mt-4 text-2xl font-bold sm:text-3xl">Página não encontrada</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
        O endereço que indicou não existe ou foi alterado. Pode regressar à página inicial ou utilizar um dos serviços
        disponíveis.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link to="/" className="btn btn-primary">Voltar ao início</Link>
        <Link to="/pre-registo" className="btn btn-outline">Submeter pré-registo</Link>
      </div>
    </section>
  );
}
