# Conexão Segura

Gestão inteligente de Saúde e Segurança do Trabalho (SST): efetivo diário com WhatsApp, placar de dias sem acidente, DDS com temas prontos por NR, controle de EPI com alertas e ficha NR-6, ocorrências com pirâmide de segurança, exportação para Excel/CSV e backup.

## O que já tem

| Módulo | Funções |
| --- | --- |
| Painel | Placar de dias sem acidente por unidade, presentes do dia, DDS do mês, alertas de EPI, pirâmide de segurança |
| Investigação de acidentes | Aberta a partir da ocorrência, com prazo; equipe, sequência dos fatos e testemunhas; escala de gravidade real e potencial (1 a 5), probabilidade e matriz de risco; espinha de peixe pelos 6M; 5 porquês; causas imediatas, fatores contribuintes e causa raiz; ações direto no plano de ação; relatório em PDF com o diagrama |
| Taxas TF e TG | Taxa de frequência (com afastamento e total) e de gravidade pela NBR 14280, mês a mês e acumulado; HHT informado da folha, calculado pelo efetivo ou estimado; dias perdidos pela data de retorno e dias debitados (morte, incapacidade permanente) |
| Pendências | Lista única de tudo que está vencido ou vencendo em todos os módulos (EPI, extintores, CIPA, treinamentos, ASO, plano de ação, permissões, prazos do INSS), com filtro e exportação |
| Relatórios | Resumo mensal de SST (efetivo, ocorrências, pirâmide, DDS, treinamentos, EPI, inspeções, ações, permissões, afastados) em PDF, Excel e CSV |
| Placar (modo TV) | Tela cheia para TV na portaria ou refeitório, com recorde e lembrete do dia |
| Efetivo diário | Chamada por equipe (presente, falta, atestado, férias, afastado, folga) e mensagem pronta para o grupo do WhatsApp |
| DDS | 37 temas prontos por NR (NR-01, 06, 10, 11, 12, 15, 17, 18, 20, 23, 26, 31, 33, 35), lista de presença e PDF mensal com folha de assinaturas |
| EPI | Catálogo com CA e validade, troca prevista por colaborador, estoque mínimo, custos por mês e por EPI, ficha de entrega NR-6 em PDF, bloqueio de entrega com CA vencido. Comprovação de entrega: o colaborador assina na tela e é tirada uma foto, com data, hora e localização; vários EPIs entregues juntos ficam num único termo (uma assinatura, uma foto). Entregas coletivas ficam com assinatura pendente até serem assinadas |
| Ocorrências | Acidente com afastamento (zera o placar), sem afastamento, simples atendimento, ambiental e patrimonial, com envolvidos próprios, terceiros e comunidade |
| Desvios e incidentes | Desvios e incidentes (quase acidentes). Pirâmide: topo com afastamento, meio sem afastamento, base = simples atendimento + incidente + desvio |
| Afastados e contestação | Benefícios B91, B92, B93, B94, B31, CAT de óbito; linha do tempo (ciência da empresa, jurídico, protocolo no INSS, decisão, recurso); prazos de contestação do NTEP e recurso; parecer de chance; impacto em reais no FAP; dossiê em PDF |
| FAP · projeção | Projeção das 3 próximas vigências (Resolução CNPS 1.347/2021): frequência, gravidade, custo, vínculos, massa salarial, rotatividade, travas por óbito/invalidez e por rotatividade, RAT ajustado e custo em reais |
| Extintores | Recarga, teste hidrostático, inspeção mensal com checklist, localização e alertas |
| CIPA e CIPATR | Mandatos (CIPA 1 ano, CIPATR 2 anos), eleitos e indicados, titulares e suplentes, treinamento, estabilidade até 1 ano após o mandato, alerta de nova eleição e de cipeiro desligado |
| Rotatividade | Lançamento mensal por unidade (admissões e desligamentos por tipo), taxa geral, taxa do FAP e média de 2 anos com alerta acima de 75%, ligado à projeção do FAP |
| Inspeções | Checklists de frente de trabalho, veículo, máquina, alojamento, ferramentas e químicos, com % de conformidade e não conformidades que viram ações |
| Plano de ação | 5W2H simplificado: o quê, por quê, como, quem, prazo, custo, evidência, origem (inspeção, ocorrência, desvio, auditoria) e alerta de atraso |
| APR e Permissões | APR com modelos prontos e matriz de risco; PT geral, altura (NR-35), PTE espaço confinado (NR-33) com medição de gases, trabalho a quente, elétrica (NR-10), escavação e içamento; checagem de treinamento da equipe; PDFs |
| Treinamentos | Catálogo por NR, matriz por função, validade e alertas |
| ASO | Último exame por colaborador, resultado e vencimento do periódico |
| Colaboradores | Cadastro, cadastro rápido colando lista ou importando planilha |
| Administração | Várias empresas e unidades, backup e restauração |

## Rodar no computador

```bash
npm install
npm run dev
```

Sem configuração, o app abre em **modo demonstração** com dados fictícios salvos no navegador.

## Colocar no ar (produção)

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. No SQL Editor do Supabase, rode o arquivo `supabase/schema.sql`.
3. Crie um projeto em [vercel.com](https://vercel.com) importando este repositório.
4. Em Vercel > Settings > Environment Variables, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (Supabase > Project Settings > API).
5. Faça o deploy. Cada cliente cria a conta, cadastra a empresa e as unidades.

Os dados de cada empresa ficam isolados por regras de acesso no banco (Row Level Security).

## Estrutura

- `src/lib/store.ts`: camada de dados (Supabase ou modo demonstração)
- `src/lib/rules.ts`: regras de negócio (placar, efetivo, mensagem de WhatsApp, alertas de EPI)
- `src/lib/ddsThemes.ts`: biblioteca de temas de DDS
- `src/lib/pdf.ts`: ficha NR-6 e relatório mensal de DDS
- `src/pages/`: telas
- `supabase/schema.sql`: banco de dados

## Próximas fases

APR, alojamento, contatos, convites de usuários por empresa.

## Modo offline

Com Supabase configurado, o app funciona sem internet no campo:

- Pode ser instalado no celular ou tablet (Adicionar à tela inicial) e abre sem sinal.
- Leituras ficam guardadas no aparelho; gravações sem sinal entram numa fila.
- Quando o sinal volta, a fila é enviada sozinha (ou ao tocar no indicador no topo, que mostra quantos registros aguardam envio).
- Fotos e assinaturas são comprimidas e ficam no próprio registro. Para grandes volumes, migrar as fotos para o Supabase Storage.
