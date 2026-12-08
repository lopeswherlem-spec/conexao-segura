import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Logo } from '../components/Logo'
import { LEGAL, TERMS_DATE } from '../lib/legal'
import { GRACE_DAYS, TRIAL_DAYS } from '../lib/billing'

const contato = () => (LEGAL.email ? <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> : 'o canal de atendimento informado no aplicativo')
const quem = () => `${LEGAL.name}${LEGAL.doc ? `, inscrito(a) sob o nº ${LEGAL.doc}` : ''}${LEGAL.city ? `, com sede em ${LEGAL.city}` : ''}`

function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="legal">
      <header className="legal-head">
        <Link to="/" className="legal-brand"><Logo size={28} /> <strong>Conexão Segura</strong></Link>
        <Link to="/" className="btn ghost">← Voltar</Link>
      </header>
      <article className="legal-body">
        <h1>{title}</h1>
        <p className="muted">Versão de {TERMS_DATE}</p>
        {children}
        <p className="legal-links">
          <Link to="/termos">Termos de uso</Link> · <Link to="/privacidade">Política de privacidade</Link>
        </p>
        <Link to="/" className="btn ghost">← Voltar</Link>
      </article>
    </div>
  )
}

export function Termos() {
  return (
    <LegalShell title="Termos de uso">
      <p>
        Estes termos regulam o uso do Conexão Segura, aplicativo on-line de gestão de Saúde e Segurança do Trabalho (SST), fornecido por {quem()} (o
        "Fornecedor"). Ao criar uma conta, você declara que leu e aceita estes termos e a <Link to="/privacidade">Política de privacidade</Link>. Se
        aceitar em nome de uma empresa, declara ter poderes para isso.
      </p>

      <h2>1. O serviço</h2>
      <p>
        O Conexão Segura oferece ferramentas para registrar e acompanhar rotinas de SST, como efetivo, DDS, ocorrências, EPI, treinamentos, ASO,
        inspeções, investigações de acidentes, indicadores, afastamentos, projeção do FAP e apoio à contestação de nexo. As funções disponíveis
        dependem do plano contratado.
      </p>
      <p>
        <strong>Ferramenta de apoio.</strong> Cálculos, projeções (como FAP, taxas e prazos), checklists e modelos de documentos são estimativas
        de apoio à decisão, feitas com base nas informações que você cadastra e nas normas vigentes na data de cada versão. Eles não substituem
        a análise de profissional habilitado (técnico ou engenheiro de segurança, médico do trabalho) nem a orientação jurídica. A decisão de
        contestar benefícios, o FAP ou qualquer ato administrativo, e o cumprimento de prazos, são de responsabilidade do cliente.
      </p>

      <h2>2. Conta e acesso</h2>
      <ul>
        <li>Você é responsável pela veracidade dos dados cadastrados, pela guarda da senha e por tudo o que for feito com a sua conta.</li>
        <li>O administrador da empresa decide quem tem acesso e com qual perfil, e deve remover o acesso de quem deixar a empresa.</li>
        <li>É proibido usar o serviço para fins ilícitos, tentar acessar dados de outros clientes, copiar o sistema ou sobrecarregá-lo de propósito.</li>
      </ul>

      <h2>3. Teste grátis, planos e pagamento</h2>
      <ul>
        <li>A primeira conta tem {TRIAL_DAYS} dias de teste grátis, sem cartão. Ao final, os dados continuam guardados e o sistema fica em modo consulta até a assinatura.</li>
        <li>A assinatura é mensal, com renovação automática, paga por Pix, boleto ou cartão por meio de plataforma de pagamentos (Kiwify ou Asaas). Os preços e limites de cada plano estão na tela "Minha assinatura".</li>
        <li>Se a mensalidade atrasar mais de {GRACE_DAYS} dias, o sistema entra em modo consulta: nada é apagado, mas não é possível registrar até a regularização.</li>
        <li>Você pode cancelar quando quiser, sem multa. O acesso continua até o fim do período já pago. Não há reembolso proporcional de mês em andamento.</li>
        <li>Na primeira contratação, você pode desistir em até 7 dias do primeiro pagamento e receber o valor de volta integralmente.</li>
        <li>Os preços podem ser reajustados com aviso prévio de pelo menos 30 dias. O novo valor vale a partir da cobrança seguinte ao aviso.</li>
      </ul>

      <h2>4. Seus dados</h2>
      <ul>
        <li>Os dados que a sua empresa cadastra pertencem a ela. O Fornecedor os trata apenas para prestar o serviço, como operador, conforme a <Link to="/privacidade">Política de privacidade</Link> e a Lei Geral de Proteção de Dados (LGPD).</li>
        <li>O cliente é o controlador dos dados dos seus colaboradores e é responsável por ter base legal para cadastrá-los e por informá-los sobre esse tratamento.</li>
        <li>Você pode exportar seus registros (Excel, CSV e PDF) a qualquer momento. Após o cancelamento, os dados ficam disponíveis para consulta e exportação por 90 dias e depois são excluídos, salvo obrigação legal de guarda.</li>
      </ul>

      <h2>5. Disponibilidade e suporte</h2>
      <p>
        O Fornecedor se empenha para manter o serviço disponível e seguro, mas podem ocorrer interrupções para manutenção ou por falhas de
        terceiros (internet, hospedagem). O aplicativo funciona offline no celular e envia os registros quando o sinal volta. Recomendamos
        exportar periodicamente os documentos importantes. O suporte é feito por {contato()}.
      </p>

      <h2>6. Responsabilidade</h2>
      <p>
        O Fornecedor não responde por decisões tomadas com base em dados incorretos ou incompletos cadastrados pelo cliente, por prazos
        perdidos, multas, autuações ou resultados de processos administrativos e judiciais, nem por danos indiretos e lucros cessantes. Quando
        houver responsabilidade, ela fica limitada ao valor pago pelo cliente nos 12 meses anteriores ao fato. Nada nestes termos afasta
        direitos que a lei não permite limitar.
      </p>

      <h2>7. Propriedade intelectual</h2>
      <p>O software, a marca Conexão Segura, os textos, modelos e a metodologia do aplicativo pertencem ao Fornecedor. A assinatura dá direito de uso enquanto estiver ativa, sem transferência de propriedade.</p>

      <h2>8. Alterações e encerramento</h2>
      <p>
        Estes termos podem ser atualizados. Mudanças relevantes serão avisadas no aplicativo ou por e-mail com antecedência razoável. O
        Fornecedor pode suspender contas que violem estes termos, com aviso prévio sempre que possível.
      </p>

      <h2>9. Lei e foro</h2>
      <p>
        Aplica-se a lei brasileira. Fica eleito o foro do domicílio do cliente quando ele for consumidor; nos demais casos, o foro
        {LEGAL.city ? ` da comarca de ${LEGAL.city}` : ' do domicílio do Fornecedor'}.
      </p>

      <h2>10. Contato</h2>
      <p>Dúvidas sobre estes termos: {contato()}.</p>
    </LegalShell>
  )
}

export function Privacidade() {
  return (
    <LegalShell title="Política de privacidade">
      <p>
        Esta política explica como o Conexão Segura, fornecido por {quem()}, trata dados pessoais, de acordo com a Lei nº 13.709/2018 (LGPD).
      </p>

      <h2>1. Papéis de cada um</h2>
      <ul>
        <li><strong>Dados dos colaboradores</strong> que a sua empresa cadastra (por exemplo, nome, função, ASO, afastamentos e entregas de EPI): a sua empresa é a <strong>controladora</strong> e o Conexão Segura é o <strong>operador</strong>, tratando os dados só para prestar o serviço e conforme as instruções do cliente.</li>
        <li><strong>Dados de cadastro e uso</strong> dos usuários do aplicativo (nome, e-mail, dados de pagamento): o Conexão Segura é o controlador.</li>
      </ul>

      <h2>2. Quais dados tratamos</h2>
      <ul>
        <li>Usuários: e-mail, senha (guardada de forma criptografada pelo provedor de autenticação), empresa, perfil de acesso e registros de uso necessários à segurança.</li>
        <li>Assinatura: nome ou razão social, CPF ou CNPJ, telefone e e-mail do responsável pelo pagamento. Dados de cartão são digitados direto na plataforma de pagamento e não passam pelo Conexão Segura.</li>
        <li>Colaboradores, conforme o que o cliente cadastrar: nome, matrícula, função, unidade, presença, treinamentos, entregas de EPI com assinatura, foto e localização do momento da entrega, ocorrências e acidentes.</li>
        <li><strong>Dados sensíveis de saúde</strong>: resultados de ASO, CID e informações de afastamentos e benefícios do INSS. Eles são tratados para cumprimento de obrigações legais de SST e previdenciárias, para o exercício regular de direitos em processos administrativos e para a tutela da saúde (art. 11, II, "a", "d" e "f" da LGPD), sob responsabilidade da empresa controladora.</li>
      </ul>

      <h2>3. Para que usamos</h2>
      <ul>
        <li>Prestar o serviço: guardar, organizar e exibir os registros, gerar relatórios, alertas e documentos.</li>
        <li>Gerenciar a conta, a assinatura e a cobrança.</li>
        <li>Dar suporte, prevenir fraudes e manter a segurança do sistema.</li>
        <li>Cumprir obrigações legais e regulatórias.</li>
      </ul>
      <p>Não vendemos dados pessoais e não os usamos para publicidade.</p>

      <h2>4. Com quem compartilhamos</h2>
      <p>Somente com prestadores necessários ao funcionamento do serviço (suboperadores), que seguem obrigações de segurança e confidencialidade:</p>
      <ul>
        <li><strong>Supabase</strong>: banco de dados e autenticação. Os servidores ficam nos Estados Unidos.</li>
        <li><strong>Cloudflare</strong>: hospedagem e entrega do aplicativo, e estatísticas de visitas sem cookies e sem identificar o visitante (Cloudflare Web Analytics).</li>
        <li><strong>Kiwify</strong> (e, se usado, <strong>Asaas</strong>): processamento de pagamentos e assinaturas.</li>
      </ul>
      <p>
        Como parte dos dados é armazenada fora do Brasil, a transferência internacional é feita com prestadores que adotam cláusulas contratuais
        e padrões de proteção compatíveis com a LGPD (art. 33). Dados também podem ser compartilhados por ordem judicial ou exigência legal.
      </p>

      <h2>5. Segurança</h2>
      <ul>
        <li>Comunicação criptografada (HTTPS) e senhas protegidas pelo provedor de autenticação.</li>
        <li>Isolamento por empresa no banco de dados: cada usuário só acessa as empresas em que foi autorizado.</li>
        <li>Perfis de acesso (administrador, gestor, técnico, leitura) definidos pelo cliente.</li>
        <li>No celular, o aplicativo guarda uma cópia dos dados no próprio aparelho para funcionar sem internet. Proteja o aparelho com senha e saia da conta em aparelhos compartilhados.</li>
      </ul>
      <p>Se houver incidente de segurança que possa causar risco ou dano relevante, avisaremos o cliente controlador sem demora, para que ele cumpra suas obrigações perante a ANPD e os titulares.</p>

      <h2>6. Por quanto tempo guardamos</h2>
      <p>
        Enquanto a conta estiver ativa. Após o cancelamento, os dados ficam disponíveis por 90 dias para consulta e exportação e depois são
        excluídos, salvo quando a lei exigir guarda por mais tempo. Documentos de SST costumam ter prazos legais de guarda longos (por exemplo,
        registros de saúde ocupacional): cabe ao cliente exportar e guardar o que precisar.
      </p>

      <h2>7. Direitos dos titulares</h2>
      <p>
        O titular pode pedir confirmação, acesso, correção, anonimização, portabilidade, eliminação e informações sobre compartilhamento (art. 18
        da LGPD). Para dados de colaboradores, o pedido deve ser feito à empresa empregadora, que é a controladora; o Conexão Segura ajuda o
        cliente a atendê-lo. Para dados da sua conta de usuário, fale direto conosco.
      </p>

      <h2>8. Cookies e armazenamento local</h2>
      <p>Usamos apenas armazenamento essencial no navegador, para manter você conectado e permitir o uso offline. Não usamos cookies de publicidade nem de rastreamento.</p>

      <h2>9. Encarregado e contato</h2>
      <p>Encarregado pelo tratamento de dados: {LEGAL.name}. Contato: {contato()}.</p>

      <h2>10. Alterações</h2>
      <p>Esta política pode ser atualizada. A versão em vigor fica sempre disponível nesta página, com a data no topo.</p>
    </LegalShell>
  )
}
