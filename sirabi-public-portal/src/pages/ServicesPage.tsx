import { Link } from 'react-router-dom';
import { Alert, PageHeader } from '../components/ui';

const SERVICES = [
  {
    to: '/pre-registo',
    title: 'Pré-registo',
    description:
      'Submeta os seus dados pessoais essenciais, residência e situação documental. Recebe uma referência única para acompanhar o pedido.',
    action: 'Submeter pré-registo',
  },
  {
    to: '/acompanhar',
    title: 'Acompanhamento do pedido',
    description:
      'Consulte o estado do pré-registo através da referência e do número de telefone indicado na submissão. A consulta exige sempre esta verificação adicional.',
    action: 'Consultar estado',
  },
  {
    to: '/centros',
    title: 'Centros de atendimento',
    description:
      'Consulte a lista de centros disponíveis, respetiva província, endereço e horário de funcionamento antes de se deslocar.',
    action: 'Ver centros',
  },
  {
    to: '/noticias',
    title: 'Notícias e informação',
    description:
      'Acompanhe comunicados, orientações práticas e novidades sobre o funcionamento do SIRABI e do atendimento ao cidadão.',
    action: 'Ver notícias',
  },
];

export default function ServicesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Serviços"
        title="Serviços disponíveis no portal"
        description="Todos os serviços do portal público são gratuitos e podem ser utilizados a partir de qualquer dispositivo com ligação à Internet."
      />

      <section className="container-page py-12 sm:py-16">
        <div className="grid gap-6 md:grid-cols-2">
          {SERVICES.map((service) => (
            <article key={service.to} className="card flex flex-col p-6">
              <h2 className="text-lg font-bold">{service.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{service.description}</p>
              <Link to={service.to} className="btn btn-outline btn-sm mt-5 self-start">
                {service.action}
              </Link>
            </article>
          ))}
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          <div className="card p-6 sm:p-8">
            <h2 className="text-xl font-bold">O que precisa para o pré-registo</h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              {[
                'Nome completo, sexo e data de nascimento (é necessário ter 18 anos ou mais).',
                'Número de telefone válido em Angola (9 dígitos ou +244 seguido de 9 dígitos).',
                'Endereço de email, se pretender indicá-lo (opcional).',
                'Província de residência e, quando disponível, município e comuna.',
                'Indicação da sua situação documental atual.',
              ].map((item) => (
                <li key={item} className="flex gap-2.5">
                  <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <Alert type="info">
              <strong>Antes de submeter:</strong> confirme que os dados estão corretos. A referência gerada é a única forma de
              acompanhar o pedido e não contém dados pessoais.
            </Alert>
            <Alert type="warning">
              <strong>Sem custos:</strong> o pré-registo é gratuito. Nunca efetue pagamentos nem partilhe códigos ou dados
              pessoais com terceiros em nome do SIRABI.
            </Alert>
            <Alert type="success">
              <strong>Privacidade:</strong> a consulta de acompanhamento exige a referência e o número de telefone indicado na
              submissão, impedindo o acesso de terceiros.
            </Alert>
          </div>
        </div>
      </section>
    </>
  );
}
