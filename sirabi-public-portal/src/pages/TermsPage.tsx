import { PageHeader } from '../components/ui';

export default function TermsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Jurídico"
        title="Termos de Utilização"
        description="Condições gerais de acesso e utilização do portal público do SIRABI."
      />
      <section className="container-page py-12 sm:py-16">
        <div className="card prose-inst max-w-4xl p-6 sm:p-10">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Última atualização: janeiro de 2027</p>

          <h2>1. Objeto</h2>
          <p>
            Os presentes termos regulam o acesso e a utilização do portal público do SIRABI, disponível para consulta livre e
            gratuita. Ao utilizar o portal, o utilizador declara conhecer e aceitar estas condições.
          </p>

          <h2>2. Natureza do serviço</h2>
          <ul>
            <li>O portal permite submeter pré-registos, acompanhar o estado das submissões e consultar informação institucional.</li>
            <li>O pré-registo não constitui um pedido oficial de emissão de Bilhete de Identidade nem garante a sua obtenção.</li>
            <li>Nenhum pedido é aprovado automaticamente. A análise e decisão competem aos serviços competentes.</li>
            <li>O serviço é gratuito, não sendo exigido qualquer pagamento através do portal.</li>
          </ul>

          <h2>3. Deveres do utilizador</h2>
          <ul>
            <li>Fornecer dados verdadeiros, completos e atualizados;</li>
            <li>Utilizar o portal apenas para fins lícitos e relacionados com as finalidades do SIRABI;</li>
            <li>Não tentar aceder a dados de terceiros nem contornar os mecanismos de verificação;</li>
            <li>Não introduzir conteúdos maliciosos, automatismos abusivos ou sobrecarregar o serviço;</li>
            <li>Guardar em local seguro a referência recebida e não a partilhar com terceiros.</li>
          </ul>

          <h2>4. Submissões</h2>
          <p>
            A submissão de dados falsos ou de terceiros sem autorização pode impedir o normal prosseguimento do pedido e ser
            comunicada às autoridades competentes. O SIRABI reserva-se o direito de rejeitar submissões manifestamente
            inválidas ou abusivas.
          </p>

          <h2>5. Disponibilidade e limitação de responsabilidade</h2>
          <p>
            O portal pode ser temporariamente interrompido para manutenção ou por motivos alheios ao seu controlo. Em caso de
            indisponibilidade, os dados já submetidos não são perdidos nem comprometidos. O SIRABI não se responsabiliza por
            danos resultantes da utilização indevida do portal ou da impossibilidade de acesso por falhas de rede do
            utilizador.
          </p>

          <h2>6. Proteção de dados</h2>
          <p>
            O tratamento de dados pessoais rege-se pela Política de Privacidade, que faz parte integrante destes termos.
          </p>

          <h2>7. Alterações</h2>
          <p>
            Os presentes termos podem ser atualizados a qualquer momento. A versão em vigor é sempre a publicada nesta página,
            com indicação da data da última atualização.
          </p>
        </div>
      </section>
    </>
  );
}
