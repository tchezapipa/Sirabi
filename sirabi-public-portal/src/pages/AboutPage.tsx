import { Link } from 'react-router-dom';
import { PageHeader } from '../components/ui';

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="Institucional"
        title="Sobre o SIRABI"
        description="O Sistema de Registo e Acompanhamento de Adultos sem Bilhete de Identidade organiza o apoio a cidadãos adultos que nunca tiveram, perderam ou necessitam de regularizar o seu Bilhete de Identidade."
      />

      <section className="container-page grid gap-10 py-12 sm:py-16 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="prose-inst max-w-none">
          <h2>O que é o SIRABI</h2>
          <p>
            O SIRABI é um sistema institucional de registo e acompanhamento de adultos sem Bilhete de Identidade. Reúne, de
            forma organizada e segura, a informação necessária para orientar cada cidadão ao longo do processo de obtenção do
            documento, sem substituir os serviços oficiais de identificação.
          </p>
          <p>
            Este portal público é a porta de entrada acessível a todos os cidadãos. Permite submeter um pré-registo, acompanhar
            o estado da submissão e consultar informação útil sobre centros de atendimento e notícias institucionais.
          </p>

          <h2>Missão</h2>
          <p>
            Aproximar o cidadão dos serviços, reduzir deslocações desnecessárias e garantir que cada pedido é acompanhado com
            rigor, confidencialidade e respeito pela dignidade da pessoa.
          </p>

          <h2>Âmbito de atuação</h2>
          <ul>
            <li>Adultos com 18 anos ou mais que nunca tiveram Bilhete de Identidade.</li>
            <li>Cidadãos que perderam, danificaram ou deixaram expirar o seu Bilhete de Identidade.</li>
            <li>Cidadãos que nunca solicitaram o Bilhete de Identidade ou que se encontram noutra situação documental.</li>
          </ul>
          <p>
            O pré-registo apresentado neste portal não constitui, por si só, um pedido oficial de emissão de documento nem
            confere qualquer direito adquirido. A validação de identidade e a decisão final competem aos serviços competentes,
            em atendimento presencial.
          </p>

          <h2>Princípios</h2>
          <div className="not-prose mt-4 grid gap-4 sm:grid-cols-2">
            {[
              { title: 'Segurança e privacidade', text: 'Os dados submetidos são tratados de forma confidencial e utilizados apenas para as finalidades do SIRABI.' },
              { title: 'Sem aprovação automática', text: 'Nenhum pedido é aprovado automaticamente pelo portal. Cada situação é analisada pelos serviços competentes.' },
              { title: 'Transparência', text: 'O cidadão recebe uma referência e pode acompanhar o estado do seu pré-registo a qualquer momento.' },
              { title: 'Acompanhamento próximo', text: 'O percurso é orientado para que cada cidadão saiba o que fazer e onde se dirigir.' },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-bold text-brand-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.text}</p>
              </div>
            ))}
          </div>
        </div>

        <aside className="space-y-5">
          <div className="card p-6">
            <h2 className="text-base font-bold">O que o portal faz</h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {[
                'Recebe pré-registos com os dados essenciais.',
                'Devolve uma referência única e aleatória.',
                'Permite acompanhar o estado com verificação adicional.',
                'Divulga centros de atendimento e notícias.',
              ].map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-0.5 text-emerald-600" aria-hidden="true">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-6">
            <h2 className="text-base font-bold">O que o portal não faz</h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {[
                'Não aprova cidadãos nem emite documentos.',
                'Não altera registos oficiais.',
                'Não permite consultar dados de terceiros.',
                'Não substitui o atendimento presencial.',
              ].map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-0.5 text-red-500" aria-hidden="true">✕</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <Link to="/pre-registo" className="btn btn-primary w-full">Iniciar pré-registo</Link>
        </aside>
      </section>
    </>
  );
}
