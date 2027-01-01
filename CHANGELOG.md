# Changelog

Formato: data — branch — resumo. Itens mais recentes no topo.

## 2027-01-01 — `claude/consertos-e-pacotes` — Datas, contagem de dias e pacotes
Nenhuma função nova. Nenhum dado é alterado.
- Dias até o prazo contam pelo calendário, sem depender da hora (`diasAte` em `src/lib/format.ts`). Antes podiam mostrar um dia a mais.
- Data de andamento e de pagamento sem hora mostra o próprio dia, não a noite anterior.
- "Números do escritório": as barras dos gráficos voltam a aparecer (saíam brancas sobre fundo branco).
- Celular: o título do processo fica acima dos botões, sem ser espremido.
- Pacotes: `dompurify`, `minimatch` e os seletores usados na montagem do CSS atualizados. `npm audit` sem avisos.

## 2027-01-01 — `claude/pronto-para-segunda` — Consertos da rotina da equipe
Nenhuma função nova e nenhuma mudança de visual. Nenhum dado é alterado.
### Telas
- Financeiro: contrato de êxito ou misto, pagamento por transferência, cartão e adiantamento, e repasse por transferência usavam
  opções que o banco recusa. Conciliação não acusa mais parcela paga em outro mês. Fechamento não desconta o repasse duas vezes.
  Repasses por parceiro e Comissões de fechamento voltam a carregar.
- Rascunho antigo não troca mais os dados de um prazo ou cliente já salvo, nem leva uma intimação para a tarefa de outra.
- Ficha de atendimento salva o que foi digitado antes da IA, do anexo e da exclusão.
- Intimações e itens mostram a data certa (antes, um dia a menos). "Números do escritório" volta a carregar.
- Painel inicial usa a responsável atual da tarefa. O botão "Próximo prazo" do processo abre a janela.
- Peça: dado que falta no cadastro continua à vista como {{campo}}, em vez de sumir do texto.
- A tela avisa quando o banco não gravou (portal, credencial, fase, anexo). Pessoa inativa vê a explicação ao entrar.

## 2026-12-29 — `claude/prazos-pais-todo` — Prazos no país todo
### Prazos
- `src/lib/tribunais.ts` lê o tribunal pelo número do processo: 27 estaduais, 6 federais, 24 do trabalho e os superiores.
- `src/lib/calendarios-2027.ts`: calendário de 62 tribunais, com o ato e a fonte. 19 foram comparados dia por dia com o texto
  no site do tribunal; 6 foram achados, mas falta comparar (STJ, TRF5, TRT4, TRT5, TJDFT, TJPA); 22 só em notícia; 15 sem calendário.
  Fora dos 19, só estende o prazo o dia que está em lei. O resto vira aviso, com a data até onde o prazo iria se o tribunal parar.
  **Muda no TJMT e no TRT23:** segunda de Carnaval, Quinta-feira Santa, Corpus Christi e outros dias que não estão em lei deixam de contar
  como parados até a gestora conferir o ato.
- Cidade pelo código de origem só onde o tribunal publica a tabela e ela foi lida (TJSP, TRF3, TRF4). Não há tabela nacional aberta.
- Feriado das capitais só avisa. As outras cidades entram pela tela de feriados locais, agora com o estado.
- **Calendário dos tribunais** em Configurações > Controladoria: o que entra na conta, o que falta e o botão **Conferi**, que grava em
  `feriados` com a sigla do tribunal em `uf` (vale só para ele). Sem migration.
### Celular
- Janelas com dois botões: agora há espaço entre eles.
- Quanto rende cada tese: o valor que fica no escritório passou para a primeira coluna depois da tese.

## 2026-12-29 — `claude/melhorias-2027` — Melhorias do Plano 2027
### Prazos, audiências e perícias
- Contagem nova em `src/lib/prazos-forenses.ts`: recesso de 20/12 a 20/1, feriados por tribunal (TJMT, TRF1, TRT23), suspensão
  do TST em 21 e 22/01/2027, disponibilização no Diário, dias corridos do INSS. Na dúvida, a data sugerida é a mais cedo e a tela avisa.
- Prazo já lançado não é recalculado ao abrir. A Controladoria mostra os que merecem revisão, sem alterar nada.
- Tela **Audiências e perícias** (`/audiencias`), com horário no formulário, o que falta em cada evento e lembrete para copiar.
- Feriados locais em Configurações > Controladoria (tabela `feriados`, que já existia).
### Planilhas
- Sai a biblioteca `xlsx` (falhas GHSA-4r6h-8v6p-xvw6 e GHSA-5pgg-2g8v-p4x9, sem correção no npm). Leitura e escrita agora em
  `src/lib/planilha.ts`, com limite de tamanho. A importação envia CSV ao servidor. O formato antigo `.xls` pede para salvar como `.xlsx`.
### Dia a dia
- **Pedidos no INSS** (`/inss`): por situação, com os parados há 30 ou 90 dias; exigência e negativa viram prazo de 30 dias corridos.
- **Mensagens do portal** (`/mensagens-portal`): a equipe lê e responde o que o cliente escreve, com número no menu.
- Busca geral acha peças pelo título e pelo nome do cliente. Criar prazo a partir de Intimações usava uma origem que o banco recusa: corrigido.
- **Quanto rende cada tese** (`/financeiro/teses`), caminhos sugeridos por tese em Fluxos e estrutura de modelos em Peças. Só valem depois de salvos.
- Ícone na tela do celular (`manifest.webmanifest`), **Arrumar o menu** e dois painéis à vista para a gestora. Nenhuma tela foi apagada.
- Nada nesta leva depende de migration.

## 2026-12-29 — `claude/agente-ia` — Agentes de atendimento (modo de teste)
### Adicionado
- Parte **Agentes** na central: uma agente por setor e um roteiro por tese (perguntas, sinais de alerta, honorários e
  documentos), quem libera o contrato, quando chama uma pessoa, modelo, limite de gasto e teste de ponta a ponta com pessoa inventada.
- Função `agente-atendimento` pronta para a chave da OpenAI, só para ensaio da gestora, e migration aditiva
  `20261229150000` (configuração com histórico e gasto). **Nada publicado nem aplicado.** Ver `docs/AGENTE_ATENDIMENTO.md`.

## 2026-12-28 — `claude/central-atendimento` — Central de atendimento (modo de teste)
### Adicionado
- Tela **Central (teste)** em Comercial (`/comercial/central-teste`, só gestora): conversas por situação
  (sem retorno, para responder, para chamar, sem próximo contato), setores com prazo próprio, passar com
  "Assumir", ficha ao lado, etiquetas, notas, próximo contato, funil, respostas prontas e robô simulado que
  só escreve rascunho. Setores, teses, perguntas, etapas, etiquetas, respostas e robô são editados na tela.
- Segunda volta: tela **Hoje**, áudio com transcrição, foto e documento com lista por tese, busca na conversa,
  mensagens curtas em sequência, mensagem programada e retornos por tese (param quando a pessoa responde), proposta
  até virar cliente com contrato e caso, robô por tese com pergunta condicional, **Resultados** e quem só acompanha.
- Visual claro em todas as telas: menu ao lado no computador e embaixo no celular, listas com linhas finas, estado
  por ponto e texto, um botão principal por tela. As opções de simular ficam no botão **Teste**. O botão flutuante da Bia
  não aparece nesta tela, para não cobrir o menu e o envio.
- Só dados inventados, guardados no navegador (`localStorage`). Não lê nem grava no Supabase, não envia
  mensagem e não tem migration. Regras em `src/lib/central`, com testes; a troca para dados reais fica em
  `src/pages/comercial/central/useCentral.ts`.

## 2026-12-06 — `claude/nifty-hopper-r21jce` — Melhorias para o mutirão
### Adicionado
- Card **Meus casos para acompanhar** no "Meu dia" e no Painel operacional (vencidos e próximos 3 dias).
- **Atualização rápida** do acompanhamento na ficha do caso (próxima providência + data, atalhos +2/+7/+15 dias).
- **Contratos sem encaminhamento**: o indicador do Escritório em Dia agora abre a lista paginada,
  com "Registrar caso" já vinculando cliente e contrato. Migration aditiva
  `20261206230000_juris_one_contratos_sem_encaminhamento.sql` (RPC sem valores financeiros).
- Busca global (Ctrl+K) passa a encontrar **casos pré-processuais**.
### Corrigido
- Busca global escondia resultados do servidor (ex.: busca por CPF com pontuação) por causa do
  filtro local do componente — desativado (`shouldFilter={false}`).
- Termos com vírgula ou parênteses quebravam a consulta da busca global (`src/lib/busca.ts`).

## 2026-12-06 — `claude/nifty-hopper-r21jce` — Juris One Fase 1 e 2 (núcleo do mutirão)
### Adicionado
- Migration aditiva `20261206210000_juris_one_preprocessual_mutirao.sql`: `casos_juridicos`,
  `casos_checklist`, `casos_historico`, `mutirao_conferencias`, `mutirao_eventos`, view
  `mutirao_clientes`, coluna `controladoria_itens.caso_id`, RPCs `protocolar_caso`,
  `casos_aplicar_checklist_servico`, `mutirao_definir_situacao`, `mutirao_distribuir_lote`,
  `mutirao_indicadores`, com RLS.
- Tela **Central pré-processual** (`/pre-processual`): lista paginada, Kanban, filtros, atalhos,
  ficha do caso com checklist, histórico, notas, tarefas e confirmação de protocolo.
- Tela **Operação Escritório em Dia** (`/escritorio-em-dia`): indicadores, progresso geral e por
  colaboradora, distribuição de lotes, situação de auditoria por cadastro.
- Aba **Casos** na ficha do cliente, com conferência do mutirão.
- Itens de menu "Escritório em Dia" (Início) e "Pré-processual" (Produção jurídica).
- Testes: `src/lib/casos.test.ts`, `tests/juris-one/preprocessual-sql.mjs` (no CI),
  `tests/juris-one/interface.cjs` (navegador, dados sintéticos).
- Documentação: AGENTS.md, CLAUDE.md, docs/ARCHITECTURE, DATABASE, ROADMAP, PROJECT_STATUS,
  DECISIONS, DEPLOYMENT.
