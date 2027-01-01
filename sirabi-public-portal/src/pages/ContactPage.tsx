import { Link } from 'react-router-dom';
import { Alert, PageHeader } from '../components/ui';

export default function ContactPage() {
  return (
    <>
      <PageHeader
        eyebrow="Contactos"
        title="Fale com o SIRABI"
        description="Conheça os canais disponíveis para esclarecer dúvidas sobre o portal público e o atendimento."
      />

      <section className="container-page grid gap-8 py-12 sm:py-16 lg:grid-cols-3">
        <div className="card p-6">
          <h2 className="text-lg font-bold">Atendimento presencial</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            O atendimento é realizado nos centros de atendimento do SIRABI. Consulte a lista atualizada antes de se deslocar.
          </p>
          <Link to="/centros" className="btn btn-outline btn-sm mt-5">Ver centros de atendimento</Link>
        </div>

        <div className="card p-6">
          <h2 className="text-lg font-bold">Contacto institucional</h2>
          <dl className="mt-3 space-y-3 text-sm">
            <div>
              <dt className="font-medium text-slate-500">Email</dt>
              <dd className="mt-0.5">
                <a className="font-semibold text-brand-700 hover:underline" href="mailto:geral@sirabi.ao">geral@sirabi.ao</a>
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Localização</dt>
              <dd className="mt-0.5 text-slate-700">Luanda, Angola</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Horário</dt>
              <dd className="mt-0.5 text-slate-700">Dias úteis, das 08h00 às 15h30</dd>
            </div>
          </dl>
        </div>

        <div className="card p-6">
          <h2 className="text-lg font-bold">Acompanhamento de pedidos</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Para saber o estado do seu pré-registo, utilize a página de acompanhamento com a referência recebida e o número de
            telefone indicado na submissão.
          </p>
          <Link to="/acompanhar" className="btn btn-primary btn-sm mt-5">Consultar estado</Link>
        </div>
      </section>

      <section className="container-page pb-14 sm:pb-20">
        <Alert type="warning">
          <strong>Proteja os seus dados:</strong> não envie números de telefone, datas de nascimento, cópias de documentos nem
          referências de acompanhamento por email. Para questões sobre um pedido específico, utilize exclusivamente a área de
          acompanhamento deste portal.
        </Alert>
      </section>
    </>
  );
}
