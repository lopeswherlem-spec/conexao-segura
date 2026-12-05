export interface DdsTheme {
  id: string
  nr: string
  title: string
  points: string[]
  question: string
}

const t = (id: string, nr: string, title: string, points: string[], question: string): DdsTheme => ({
  id,
  nr,
  title,
  points,
  question,
})

/** Biblioteca de temas prontos de DDS, organizados por NR. Textos originais para leitura em 5 a 10 minutos. */
export const DDS_THEMES: DdsTheme[] = [
  // NR-01 / Gerais
  t('nr01-direito-recusa', 'NR-01', 'Direito de recusa', [
    'Todo trabalhador pode interromper uma atividade quando houver risco grave e iminente à sua vida ou saúde.',
    'Comunique imediatamente o líder ou o técnico de segurança o motivo da recusa.',
    'A atividade só volta depois que o risco for eliminado ou controlado.',
    'Ninguém pode ser punido por exercer o direito de recusa de boa-fé.',
  ], 'Você já parou uma tarefa por achar que estava insegura? O que aconteceu?'),
  t('nr01-percepcao-risco', 'NR-01', 'Percepção de risco antes de começar', [
    'Antes de iniciar, pare 1 minuto e observe o local, as ferramentas e as pessoas ao redor.',
    'Pergunte: o que pode dar errado? Quem pode se machucar?',
    'Se algo mudou em relação ao planejado, reavalie os riscos antes de seguir.',
    'Excesso de confiança é uma das principais causas de acidentes em tarefas rotineiras.',
  ], 'Qual risco da nossa atividade de hoje é mais fácil de passar despercebido?'),
  t('nr01-comunicacao-incidentes', 'NR-01', 'Por que comunicar quase acidentes', [
    'Para cada acidente grave existem dezenas de quase acidentes que avisaram antes.',
    'Comunicar não é dedurar: é proteger o colega que vai fazer a mesma tarefa amanhã.',
    'Relate o que aconteceu, onde, e o que poderia ter acontecido.',
    'Toda comunicação deve gerar uma ação de correção.',
  ], 'Qual quase acidente você viu recentemente que não foi comunicado?'),
  t('nr01-ordem-limpeza', 'NR-01', 'Ordem e limpeza (5S) no local de trabalho', [
    'Materiais fora do lugar causam tropeços, quedas e cortes.',
    'Mantenha passagens e saídas de emergência sempre livres.',
    'Descarte resíduos no local correto e separe o que não é usado.',
    'Ao final do turno, deixe o local melhor do que encontrou.',
  ], 'O que podemos organizar hoje na nossa frente de trabalho?'),
  t('nr01-calor', 'NR-15', 'Trabalho sob calor e hidratação', [
    'Beba água a cada 15 ou 20 minutos, mesmo sem sede.',
    'Sinais de alerta: tontura, dor de cabeça, cãibra, pele muito quente e confusão.',
    'Faça pausas em local sombreado nos horários mais quentes.',
    'Observe o colega: quem passa mal pelo calor nem sempre percebe sozinho.',
  ], 'Temos água fresca e sombra suficientes na nossa frente hoje?'),
  // NR-06
  t('nr06-uso-epi', 'NR-06', 'Uso correto do EPI', [
    'O EPI só protege se estiver em bom estado, no tamanho certo e bem ajustado.',
    'Use o EPI durante toda a atividade, não só quando o líder está olhando.',
    'É obrigação do trabalhador usar, guardar e conservar o EPI recebido.',
    'EPI danificado deve ser trocado imediatamente no almoxarifado.',
  ], 'Qual EPI vocês acham mais desconfortável? Como podemos melhorar isso?'),
  t('nr06-ca', 'NR-06', 'O que é o CA do EPI', [
    'O Certificado de Aprovação (CA) mostra que o EPI foi testado e aprovado.',
    'Todo EPI deve ter o número do CA gravado e dentro da validade.',
    'EPI sem CA ou com CA vencido não garante proteção.',
    'A ficha de EPI registra o que você recebeu, quando e com qual CA.',
  ], 'Você sabe onde fica o número do CA no seu capacete ou na sua luva?'),
  t('nr06-protecao-auditiva', 'NR-06', 'Proteção auditiva', [
    'A perda auditiva por ruído é lenta, sem dor e não tem volta.',
    'O protetor tipo plug deve ser inserido com a orelha puxada para cima e para trás.',
    'Protetor sujo pode causar infecção: lave ou troque conforme orientação.',
    'Se precisa gritar para falar com quem está a 1 metro, o ruído é alto demais.',
  ], 'Em quais pontos da nossa operação o ruído é mais forte?'),
  t('nr06-luvas', 'NR-06', 'Luvas certas para cada tarefa', [
    'Não existe luva universal: corte, químico, calor e eletricidade pedem luvas diferentes.',
    'Nunca use luva perto de partes rotativas de máquinas, ela pode ser puxada.',
    'Verifique furos e desgaste antes de usar.',
    'As mãos são a parte do corpo mais atingida em acidentes de trabalho.',
  ], 'Qual luva usamos em cada atividade da nossa equipe?'),
  // NR-10
  t('nr10-choque', 'NR-10', 'Riscos de choque elétrico', [
    'Só trabalhadores autorizados e treinados na NR-10 podem intervir em instalações elétricas.',
    'Considere todo circuito energizado até que se prove o contrário.',
    'Desenergize, bloqueie, sinalize e teste a ausência de tensão antes de tocar.',
    'Extensões e cabos danificados devem ser retirados de uso.',
  ], 'Quais equipamentos elétricos usamos que precisam de inspeção hoje?'),
  t('nr10-bloqueio', 'NR-10', 'Bloqueio e etiquetagem (LOTO)', [
    'Bloqueio impede que alguém religue o equipamento enquanto há pessoas trabalhando nele.',
    'Cada pessoa que trabalha no equipamento coloca o próprio cadeado.',
    'Só quem colocou o cadeado pode retirá-lo.',
    'Teste se a energia foi realmente cortada antes de começar.',
  ], 'Em quais equipamentos da unidade precisamos fazer bloqueio?'),
  // NR-11
  t('nr11-empilhadeira', 'NR-11', 'Operação de empilhadeira e pedestres', [
    'Somente operadores habilitados e com crachá podem operar.',
    'Pedestres devem usar as faixas e manter distância das máquinas em movimento.',
    'Nunca transporte pessoas no garfo ou na máquina.',
    'Carga deve estar baixa durante o deslocamento.',
  ], 'Onde pedestres e máquinas se cruzam no nosso pátio?'),
  t('nr11-levantamento-manual', 'NR-17', 'Levantamento manual de cargas', [
    'Dobre os joelhos, mantenha a coluna reta e a carga perto do corpo.',
    'Não gire o tronco com peso nas mãos: mova os pés.',
    'Peça ajuda ou use equipamento para cargas pesadas ou volumosas.',
    'Planeje o trajeto antes de levantar a carga.',
  ], 'Qual carga da nossa rotina é mais pesada ou difícil de pegar?'),
  // NR-12
  t('nr12-protecoes', 'NR-12', 'Proteções de máquinas', [
    'Proteções fixas e móveis existem para afastar mãos e corpo das partes perigosas.',
    'Nunca retire ou burle uma proteção ou sensor de segurança.',
    'Limpeza e ajuste só com a máquina parada e bloqueada.',
    'Verifique o botão de emergência antes de iniciar o turno.',
  ], 'Alguma máquina está sem proteção ou com o botão de emergência com defeito?'),
  t('nr12-motosserra', 'NR-12', 'Operação segura de motosserra', [
    'Use calça e luva de proteção contra corte, capacete com viseira e protetor auricular.',
    'Verifique corrente, freio de corrente e pino pega-corrente antes de usar.',
    'Atenção ao rebote: nunca corte com a ponta superior do sabre.',
    'Mantenha distância segura dos colegas durante o corte e a queda da árvore.',
  ], 'Fizemos o check-list da motosserra hoje?'),
  // NR-17
  t('nr17-postura', 'NR-17', 'Postura e pausas', [
    'Alterne posições e faça pequenas pausas em tarefas repetitivas.',
    'Ajuste a altura da bancada ou da cadeira ao seu corpo.',
    'Alongamentos rápidos ajudam a prevenir dores e lesões.',
    'Dor que não passa deve ser comunicada cedo ao SESMT.',
  ], 'Qual tarefa da nossa rotina mais causa dor no fim do dia?'),
  // NR-18
  t('nr18-escavacoes', 'NR-18', 'Escavações e valas', [
    'Valas acima de 1,25 m precisam de escoramento ou talude.',
    'Material escavado deve ficar a pelo menos metade da profundidade da borda.',
    'Mantenha escada de acesso a cada trecho da vala.',
    'Chuva e vibração aumentam o risco de desmoronamento.',
  ], 'As valas da obra estão escoradas e sinalizadas?'),
  t('nr18-ferramentas', 'NR-18', 'Ferramentas manuais em bom estado', [
    'Cabos soltos, rachados ou improvisados causam acidentes.',
    'Use cada ferramenta só para o fim a que se destina.',
    'Guarde ferramentas cortantes com proteção.',
    'Ferramenta com defeito deve ser separada e identificada.',
  ], 'Qual ferramenta da equipe precisa ser trocada?'),
  // NR-20 / NR-23
  t('nr23-extintores', 'NR-23', 'Uso de extintores', [
    'Conheça a localização dos extintores do seu setor.',
    'Classe A: papel e madeira. B: líquidos inflamáveis. C: equipamentos elétricos.',
    'Puxe o pino, aponte para a base do fogo, aperte o gatilho e faça movimentos de varredura.',
    'Extintor não pode ficar obstruído e deve ter selo e lacre em dia.',
  ], 'Onde está o extintor mais próximo de você agora?'),
  t('nr23-emergencia', 'NR-23', 'Plano de emergência e rota de fuga', [
    'Conheça as rotas de fuga e o ponto de encontro.',
    'Em caso de alarme, saia com calma, sem correr e sem voltar para buscar objetos.',
    'Siga as orientações da brigada.',
    'Saídas de emergência nunca podem ficar trancadas ou obstruídas.',
  ], 'Qual é o ponto de encontro da nossa unidade?'),
  t('nr20-inflamaveis', 'NR-20', 'Abastecimento e inflamáveis', [
    'Abasteça com motor desligado e longe de fontes de ignição.',
    'Não fume nem use celular durante o abastecimento.',
    'Use recipientes próprios e identificados para combustível.',
    'Tenha kit de contenção para vazamentos.',
  ], 'Onde guardamos combustível e como ele está identificado?'),
  // NR-26
  t('nr26-sinalizacao', 'NR-26', 'Sinalização de segurança', [
    'Vermelho: equipamentos de combate a incêndio. Amarelo: atenção. Verde: segurança e primeiros socorros.',
    'Placas danificadas ou escondidas não protegem ninguém.',
    'Respeite isolamentos e fitas zebradas.',
    'Produtos químicos devem ter rótulo e ficha de segurança (FDS).',
  ], 'Alguma placa ou sinalização da área precisa ser trocada?'),
  // NR-31 (rural e florestal)
  t('nr31-animais', 'NR-31', 'Animais peçonhentos', [
    'Use botina, perneira e luva ao andar em mato, roçada e pilhas de madeira.',
    'Não coloque a mão em buracos, tocos ou sob pedras sem olhar.',
    'Em caso de picada: mantenha a vítima calma, lave o local e leve ao hospital. Não faça torniquete nem corte.',
    'Se possível, fotografe o animal para ajudar no tratamento.',
  ], 'Qual o hospital mais próximo com soro antiveneno?'),
  t('nr31-agrotoxicos', 'NR-31', 'Aplicação de agrotóxicos', [
    'Use o EPI completo indicado na bula e na FDS.',
    'Respeite o intervalo de reentrada na área aplicada.',
    'Não coma, beba ou fume durante a aplicação.',
    'Lave o EPI separado das roupas da família.',
  ], 'Quem aplicou produto ontem e qual o prazo de reentrada?'),
  t('nr31-transporte', 'NR-31', 'Transporte de trabalhadores', [
    'O transporte só pode ser feito em veículo autorizado, com assentos e cinto.',
    'Ferramentas devem ir em compartimento separado das pessoas.',
    'Nunca viaje em carroceria, caçamba ou em pé.',
    'O motorista deve ser habilitado e respeitar a velocidade.',
  ], 'O ônibus ou van de hoje estava em boas condições?'),
  t('nr31-tratores', 'NR-31', 'Tratores e máquinas agrícolas', [
    'Só opere com estrutura de proteção na capotagem (EPCC) e cinto.',
    'Não transporte carona em trator.',
    'Atenção redobrada em terrenos inclinados e próximos a valas.',
    'Desligue a tomada de força antes de qualquer manutenção.',
  ], 'Onde estão as áreas mais inclinadas da nossa frente?'),
  t('nr31-raios', 'NR-31', 'Descargas atmosféricas (raios)', [
    'Ao ouvir trovão, interrompa o trabalho a céu aberto.',
    'Abrigue-se em veículo fechado ou edificação.',
    'Não fique embaixo de árvores isoladas nem perto de cercas de arame.',
    'Aguarde 30 minutos após o último trovão para retomar.',
  ], 'Qual é o abrigo mais próximo da nossa frente?'),
  t('nr31-cipatr', 'NR-31', 'O papel da CIPATR', [
    'A CIPATR identifica riscos e propõe melhorias nas frentes rurais e florestais.',
    'Qualquer trabalhador pode levar sugestões aos membros da comissão.',
    'Membros eleitos têm estabilidade durante o mandato e até um ano depois.',
    'Participe das reuniões e das eleições.',
  ], 'Quem são os membros da CIPATR da nossa unidade?'),
  // NR-33
  t('nr33-espaco-confinado', 'NR-33', 'Espaço confinado', [
    'Espaço confinado tem entrada limitada e pode ter falta de oxigênio ou gases tóxicos.',
    'Entrada só com Permissão de Entrada e Trabalho (PET) e medição de gases.',
    'Sempre há um vigia do lado de fora, que nunca entra para resgatar sozinho.',
    'Só trabalhadores treinados na NR-33 podem entrar.',
  ], 'Temos tanques, poços ou galerias que são espaços confinados?'),
  // NR-35
  t('nr35-trabalho-altura', 'NR-35', 'Trabalho em altura', [
    'Acima de 2 metros com risco de queda, é trabalho em altura.',
    'Exige treinamento NR-35, ASO apto e permissão de trabalho.',
    'Use cinto paraquedista ancorado em ponto seguro durante todo o tempo.',
    'Inspecione cinto, talabarte e trava-quedas antes de cada uso.',
  ], 'Onde ancoramos o cinto nas atividades de hoje?'),
  t('nr35-escadas', 'NR-35', 'Uso seguro de escadas', [
    'Escada de mão deve ultrapassar 1 metro o ponto de apoio.',
    'Mantenha três pontos de contato ao subir e descer.',
    'Nunca use o último degrau da escada tesoura.',
    'Escada com degrau quebrado ou improvisada deve ser descartada.',
  ], 'As escadas da unidade estão inspecionadas?'),
  // Saúde e comportamento
  t('saude-alcool', 'NR-01', 'Álcool, drogas e trabalho', [
    'Álcool e drogas reduzem reflexos e atenção, mesmo no dia seguinte.',
    'Remédios que causam sono também afetam a segurança: avise o líder.',
    'Ninguém deve trabalhar sob efeito de substâncias.',
    'A empresa pode apoiar quem precisa de ajuda: procure o RH ou o SESMT.',
  ], 'Como podemos ajudar um colega que chega sem condições de trabalhar?'),
  t('saude-sono', 'NR-01', 'Fadiga e sono', [
    'Dormir mal aumenta o risco de erros e acidentes.',
    'Na direção, a sonolência pode ser tão perigosa quanto o álcool.',
    'Sinais: bocejos, olhos pesados, dificuldade de concentração.',
    'Comunique ao líder quando não estiver em condições.',
  ], 'Quantas horas você dormiu esta noite?'),
  t('saude-mental', 'NR-01', 'Saúde mental no trabalho', [
    'Estresse, preocupações e conflitos tiram a atenção da tarefa.',
    'Converse com o líder ou com alguém de confiança quando algo não vai bem.',
    'Respeito entre colegas também é segurança.',
    'Assédio de qualquer tipo deve ser denunciado nos canais da empresa.',
  ], 'O que ajuda você a ficar bem durante a jornada?'),
  t('comport-atalhos', 'NR-01', 'Atalhos e pressa', [
    'A pressa faz pular etapas de segurança que parecem pequenas.',
    'Nenhum prazo justifica um acidente.',
    'Se o tempo não dá, avise o líder em vez de improvisar.',
    'Siga o procedimento mesmo quando “sempre fizemos assim”.',
  ], 'Qual atalho é mais comum na nossa rotina?'),
  t('comport-cuidado-ativo', 'NR-01', 'Cuidado ativo com o colega', [
    'Se vir um colega em risco, pare a atividade e avise com respeito.',
    'Agradeça quando alguém chamar sua atenção para um risco.',
    'Segurança é responsabilidade de todos, não só do técnico.',
    'Um aviso de 5 segundos pode evitar uma lesão para a vida toda.',
  ], 'Você se sente à vontade para corrigir um colega? Por quê?'),
  t('direcao-defensiva', 'NR-01', 'Direção defensiva', [
    'Use cinto de segurança em todos os bancos.',
    'Respeite os limites de velocidade nas estradas internas e rodovias.',
    'Celular ao volante é proibido, inclusive no viva-voz em áreas internas.',
    'Faça o check-list do veículo antes de sair.',
  ], 'Quais trechos do nosso trajeto são mais perigosos?'),
]

export const DDS_NRS = Array.from(new Set(DDS_THEMES.map((x) => x.nr))).sort((a, b) =>
  a.localeCompare(b, 'pt-BR', { numeric: true }),
)
