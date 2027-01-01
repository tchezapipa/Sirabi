import { PageHeader } from '../components/ui';

export default function PrivacyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Jurídico"
        title="Política de Privacidade"
        description="Informação sobre a forma como o SIRABI recolhe, utiliza, conserva e protege os dados pessoais submetidos através do portal público."
      />
      <section className="container-page py-12 sm:py-16">
        <div className="card prose-inst max-w-4xl p-6 sm:p-10">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Última atualização: janeiro de 2027</p>

          <h2>1. Responsável pelo tratamento</h2>
          <p>
            Os dados pessoais submetidos através do portal público do SIRABI são tratados pelos serviços responsáveis pelo
            sistema, para as finalidades de registo, orientação e acompanhamento de adultos sem Bilhete de Identidade.
          </p>

          <h2>2. Dados recolhidos</h2>
          <p>No formulário de pré-registo são recolhidos apenas os dados necessários à finalidade pretendida:</p>
          <ul>
            <li>Nome completo, sexo e data de nascimento;</li>
            <li>Número de telefone de contacto;</li>
            <li>Endereço de email, quando indicado voluntariamente;</li>
            <li>Província, município e comuna de residência, quando disponíveis;</li>
            <li>Situação documental e observações que o cidadão pretenda partilhar;</li>
            <li>Registo do consentimento para os termos e para esta política.</li>
          </ul>
          <p>
            O portal não solicita números de documentos de identificação, dados bancários ou informação sobre a saúde. Não são
            utilizados cookies de publicidade nem tecnologias de rastreio de terceiros.
          </p>

          <h2>3. Finalidades e fundamento</h2>
          <ul>
            <li>Registar e organizar o pré-registo do cidadão;</li>
            <li>Permitir o acompanhamento do estado do pedido através de referência e telefone;</li>
            <li>Orientar o cidadão para o atendimento presencial adequado;</li>
            <li>Produzir estatísticas agregadas e anónimas sobre a utilização do sistema;</li>
            <li>Garantir a segurança do serviço e prevenir abusos.</li>
          </ul>

          <h2>4. Partilha com terceiros</h2>
          <p>
            Os dados não são disponibilizados a terceiros nem utilizados para marketing. O acesso interno é limitado aos
            serviços e profissionais com competência para o efeito, sujeitos a deveres de confidencialidade. A consulta pública
            do estado de um pré-registo exige sempre a referência e o número de telefone indicado na submissão e nunca revela
            dados pessoais.
          </p>

          <h2>5. Conservação</h2>
          <p>
            Os dados são conservados pelo período necessário à prossecução das finalidades descritas e ao cumprimento das
            obrigações legais aplicáveis. Após esse período, são eliminados ou anonimizados de forma segura.
          </p>

          <h2>6. Segurança</h2>
          <ul>
            <li>Comunicações cifradas através de HTTPS em produção;</li>
            <li>Acesso restrito à plataforma privada de gestão, com autenticação e perfis de permissões;</li>
            <li>Registo de operações para auditoria;</li>
            <li>Limitação de tentativas e mecanismos de proteção contra abusos e automatismos;</li>
            <li>O portal público não acede diretamente à base de dados.</li>
          </ul>

          <h2>7. Direitos do titular dos dados</h2>
          <p>
            O cidadão pode solicitar o acesso, a retificação, a atualização ou a eliminação dos seus dados, bem como retirar o
            consentimento, nos termos da legislação aplicável. Para exercer estes direitos, deve contactar os serviços
            responsáveis através dos canais oficiais indicados na página de contactos.
          </p>

          <h2>8. Alterações</h2>
          <p>
            Esta política pode ser atualizada para refletir alterações do serviço ou da legislação aplicável. A data da última
            atualização será sempre indicada nesta página.
          </p>
        </div>
      </section>
    </>
  );
}
