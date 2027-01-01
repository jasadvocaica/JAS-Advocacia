# Situação do projeto — Juris One

Última atualização: 01/01/2027 (Claude Code, branch `claude/pronto-para-segunda`).

## Em andamento
- 01/01: **Consertos da rotina da equipe** no branch `claude/segunda-site`, só telas, sem migration, junto com os prazos do país todo.
  Validado: tsc, testes, build e simulação da rotina nas telas com dados inventados. Merge só com o sim da gestora.
- 29/12: **Prazos no país todo** no branch `claude/prazos-pais-todo`, pronto e sem publicar. Reconhece todos os tribunais e traz o calendário
  de 2027 com a fonte. Falta reler em janeiro os que ainda não saíram: STF, STM, TRF1, TRF6, TRT11, TRT17, TRT19, TRT22, TJAC, TJCE, TJGO, TJPI,
  TJRJ, TJRN e TJSC. Os 22 vistos só em notícia e os 6 que falta comparar (STJ, TRF5, TRT4, TRT5, TJDFT, TJPA) esperam alguém abrir o ato e tocar em **Conferi** (Configurações > Controladoria).
- 29/12: **Melhorias do Plano 2027** no branch `claude/melhorias-2027`. A gestora pediu para fazer todas. Primeira leva pronta, sem
  migration (ver `CHANGELOG.md`). Validado: tsc, testes, SQL e build. Merge só com o sim da gestora.
- 29/12: **Agentes de atendimento em modo de teste** no branch `claude/agente-ia`, em cima da central. Função, migration
  e telas prontas, sem chave, sem envio e sem publicar. Merge, migration e função só com o sim da gestora.
  O que falta para uso real está em `docs/AGENTE_ATENDIMENTO.md`.
- 28/12: **Central de atendimento em modo de teste** (branch `claude/central-atendimento`), com dados
  inventados, sem banco e sem envio. Validado: tsc, 898 testes, SQL e build. Publicação
  autorizada pela gestora em 29/12, só para gestora em Comercial > Central (teste). Para uso real faltam: tabelas de setores/passagens/teses, API oficial do WhatsApp e robô de verdade.
- Nenhuma tarefa aberta por este agente após este commit. Próximo passo depende da gestora:
  backup + aplicar as **duas** migrations (`20261206210000` e depois `20261206230000`) + merge
  (ver `docs/DEPLOYMENT.md`).
- 22/12: `main` (PRs #50–#58) integrada ao branch; conflito em `ClienteDetalhe.tsx` resolvido
  (mantidas as abas Peças/Drive da `main` + aba Casos). Revalidado: tsc, 818 testes, SQL, build, interface.
- Último lote (06/12): "Meus casos para acompanhar", atualização rápida do acompanhamento, lista de
  contratos sem encaminhamento, casos na busca global e correções da busca. Validado: tsc, 772
  testes, teste SQL, build e teste de interface com dados sintéticos.

## Diagnóstico da auditoria (Fase 1)

### Arquitetura e tecnologias
React 18 + Vite + TypeScript + shadcn/Tailwind; Supabase (Postgres/RLS, Auth, Storage, ~70 Edge
Functions); ~610 arquivos em `src` (~128 mil linhas); ~296 migrations. Três portais (interno,
parceiro, cliente). Detalhes em `docs/ARCHITECTURE.md`.

### Compilação e testes (linha de base, antes das mudanças)
- `tsc --noEmit`: sem erros. `vitest`: 82 arquivos, 757 testes passando. `vite build`: ok
  (avisos de tamanho de bundle). `eslint`: há erros pré-existentes (ex.: `any` em `AppLayout.tsx:398`).
- `tsconfig` com `strict: false` (risco de erros silenciosos — já apontado em `docs/diagnostico-2026-10.md`).

### Funcionalidades duplicadas / sobrepostas
- **Painéis:** `Dashboard` (Meu dia), `dashboard-gestor`, `painel-juliana`, `painel-operacional`,
  `painel-valeska`, `painel-producao`, `painel-agentes` — candidatos a consolidar em 2 (individual e gestora).
- **Tarefas/fluxos:** `controladoria_itens` (central), `fluxo_instancias`/`fluxo_instancia_etapas`,
  `mkt_itens` (marketing). Decisão: a central única é `controladoria_itens`.
- **Entrada de casos:** atendimentos, triagem, comercial/contratações e (agora) pré-processual.
  O pré-processual passa a ser o ponto único após a contratação.
- **Rotas de boas-vindas:** muitos aliases (`/bem-vindo`, `/boas-vindas`, `/welcome`, …).
- **Financeiro legado:** `honorarios_legado`, `pagamentos_legado` convivem com as tabelas atuais.

### Gargalos de desempenho observados
- Muitas telas buscam listas inteiras sem paginação no servidor e fazem várias consultas por tela.
- `Dashboard.tsx` com ~1.260 linhas e múltiplas consultas no carregamento.
- Bundles grandes (editor, gráficos). Rotas já são lazy.
- Histórico de HTTP 429 na Hostinger (`docs/diagnosticos/2026-11-01-http-429-hosting.md`); cache de
  assets configurado em 06/12.

### Autenticação e permissões
Supabase Auth; `user_roles` (gestor, advogado, controladoria, administrativo, estagiario);
`user_permissions` por módulo/ação; `has_permission`, `is_gestor`, `is_interno_ativo` usados nas
RLS. Auditoria anterior em `docs/auditoria-rls.md`. Menu respeita permissões.

### Integrações
- **CNJ/DataJud:** `datajud-consulta`, `datajud-lote` (cron com segredo), colunas `datajud_*`
  em `processos`, logs em `datajud_log_execucoes`. Preservada, sem alterações.
- **Intimações:** PJe Comunica/DJEN (`pje-comunica-*`, `dje-analisar`).
- **Google Calendar:** funções `google-calendar` e `controladoria-sync-calendar` existem;
  funcionamento real (OAuth, bidirecional) **não verificado** — Fase 3.
- Outras: Asaas, WhatsApp, ZapSign, Telegram, Zernio, MCP, e-mail.

### Deploy
Hostinger conectada ao GitHub (site `app.julianaaraujoadvocacia.com`); CI em PR/push na `main`.
Proteção da `main` não verificável pelo agente.

### Riscos
1. **Repositório público** com migrations, nomes de funções internas e documentação operacional.
   Não há `service_role` nem dados de clientes versionados (verificado), mas recomenda-se torná-lo privado.
2. **Sem backup verificado** feito por este agente (sem credenciais do banco). Obrigatório antes da migration.
3. `types.ts` desatualizado; `strict: false`.
4. PR de vulnerabilidades pendente: [jasadvocaica/JAS-Advocacia#19](https://github.com/jasadvocaica/JAS-Advocacia/pull/19).

## Entregue nesta etapa (Fase 2 — núcleo do mutirão)

| Item | Status | Validação |
|---|---|---|
| Migration aditiva pré-processual + mutirão | Pronta, **não aplicada** em produção | `tests/juris-one/preprocessual-sql.mjs` (PGlite) — todas as verificações passam |
| Central pré-processual (`/pre-processual`) | Implementada | Teste de navegador com dados sintéticos (lista, Kanban, ficha, protocolo, validação) |
| Escritório em Dia (`/escritorio-em-dia`) | Implementada | Teste de navegador (indicadores, marcar situação, distribuir lote) |
| Aba Casos na ficha do cliente | Implementada | tsc + build |
| Regras de domínio (`src/lib/casos.ts`) | Implementadas | 13 testes unitários |
| Suíte completa | 83 arquivos, 770 testes passando; build ok | |

## Critérios de aprovação da 1ª versão — situação
| Critério | Situação |
|---|---|
| Acessar com segurança | Existente (Supabase Auth + RLS) |
| Cadastrar e localizar clientes | Existente |
| Anexar e consultar documentos | Existente (aba Documentos) |
| Registrar casos contratados | **Novo** — após aplicar migration |
| Identificar pendências pré-processuais | **Novo** — após aplicar migration |
| Vincular processos existentes | **Novo** (protocolo por número/processo existente) |
| Distribuir tarefas | Existente (Controladoria) + tarefa a partir do caso |
| Acompanhar atividades individuais | Existente ("Meu dia") |
| Visualizar progresso do mutirão | **Novo** — após aplicar migration |
| Preservar dados anteriores | Migration 100% aditiva |
| Fluxos essenciais sem erro crítico | Validado com dados sintéticos; falta validação em produção |

## Pendências imediatas (ordem sugerida)
1. Gestora: backup + teste de restauração; aplicar migration; merge do PR.
2. Validar em produção com uma colaboradora (roteiro em `docs/DEPLOYMENT.md`).
3. Incluir no "Meu dia" os casos da colaboradora com acompanhamento vencido/hoje.
4. Revisar/documentar critérios do painel da gestora; consolidar painéis duplicados.
5. Fase 3: filas da Controladoria e Google Calendar.
