# Banco de dados — Juris One

Postgres gerenciado pelo Supabase. Migrations em `supabase/migrations` (ordem cronológica pelo prefixo).
Tipos TypeScript gerados em `src/integrations/supabase/types.ts` (**desatualizado**: não inclui
tabelas de marketing recentes nem as tabelas Juris One — regenerar com a CLI quando houver acesso).

## Tabelas centrais existentes (reaproveitadas)

| Tabela | Papel |
|---|---|
| `clientes` | Cadastro único PF/PJ (nome, CPF/CNPJ, RG, nascimento, estado civil, profissão, WhatsApp, telefones, e-mail, endereço, representante legal, origem, responsável, status, observações) |
| `honorarios_contratos` | Contratos de honorários (status: ativo, quitado, inadimplente, cancelado, suspenso) |
| `processos` | Processos judiciais e administrativos (`tipo`), integração DataJud (`datajud_*`) |
| `controladoria_itens` | **Central única de tarefas/prazos** (prazo fatal × interno, revisão, protocolo, SLA) |
| `catalogo_servicos` / `catalogo_servico_documentos` | Tipos de ação/serviço e documentos exigidos → base dos checklists configuráveis |
| `cliente_atendimentos` | Fichas de atendimento (triagem) |
| `user_roles`, `user_permissions`, `profiles` | Papéis, permissões por módulo/ação, perfis |

## Novas estruturas — migration `20261206210000_juris_one_preprocessual_mutirao.sql`

Estritamente aditiva. Reaplicável (`IF NOT EXISTS`, `CREATE OR REPLACE`).

### `casos_juridicos` — Central pré-processual
Caso contratado ainda não protocolado. Campos: cliente, contrato, atendimento, serviço do catálogo,
processo (após protocolo), título, área, tipo de ação, data de contratação, responsável, etapa,
motivo da pendência, de quem depende (`cliente|escritorio|terceiros`), documentos faltantes,
último contato, próxima providência, data de acompanhamento, prazo interno, risco jurídico,
justificativas, protocolo.

Etapas: `contrato_fechado`, `onboarding`, `documentacao_pendente`, `analise_juridica`, `elaboracao`,
`revisao`, `pronto_protocolo`, `protocolado`, `suspenso`, `encerrado`.

Restrições (CHECK):
- Etapa ≠ protocolado/encerrado ⇒ **responsável, próxima providência e data de acompanhamento obrigatórios**.
- `suspenso` exige justificativa; `encerrado` exige motivo; `protocolado` exige data;
  motivo `outros` exige observação.
- Índice único parcial em `processo_id` — um processo só nasce de um caso.

### `casos_checklist`
Itens do caso. `casos_aplicar_checklist_servico(caso)` copia os documentos do serviço do catálogo
(idempotente). Conclusão carimba autor/data por gatilho e gera histórico.

### `casos_historico`
Imutável (sem UPDATE/DELETE). Gatilhos registram criação, mudança de etapa, de responsável e de
campos-chave. Usuárias só inserem `nota`/`contato` em nome próprio.

### `controladoria_itens.caso_id`
Coluna nova opcional: tarefas da central ligadas ao caso.

### `protocolar_caso(caso, numero, tipo, data, processo_id?)`
Confirmação de protocolo. Reaproveita processo existente do **mesmo cliente** (por id ou número
CNJ normalizado); recusa número pertencente a outro cliente; cria processo se não houver; move o
caso para `protocolado`, limpa pendência, registra histórico e liga as tarefas do caso ao processo.
Idempotente.

### `mutirao_conferencias` / `mutirao_eventos` / view `mutirao_clientes`
Situação de auditoria por cliente: `nao_conferido` (padrão, inclusive ausência de registro),
`em_conferencia`, `regularizado`, `pendencia`, `aguardando_gestora` (as duas últimas exigem
observação). Escrita **somente** via:
- `mutirao_definir_situacao(cliente, situacao, observacao)` — quem tem `clientes:editar`.
- `mutirao_distribuir_lote(clientes[], conferente, lote)` — só gestora; preserva a situação.
Cada chamada gera `mutirao_eventos`. Abrir/visualizar a ficha não altera nada.

### Permissões (RLS)
`pode_acessar_casos(uid, acao)`: gestora; ou interna ativa com a ação em `clientes` ou
`controladoria` (visualizar também via `processos`). Exclusão de caso: só gestora.

## Critérios de cálculo — `mutirao_indicadores()`

Retorna somente contagens agregadas (sem dados pessoais); exige usuária interna ativa.

| Indicador | Critério |
|---|---|
| `total_clientes` | Clientes com `ativo` verdadeiro (ou nulo) |
| `nao_conferido` … `aguardando_gestora` | Contagem por situação (sem registro = não conferido) |
| `percentual_regularizacao` | regularizados ÷ total de clientes ativos × 100 (1 casa) |
| `sem_conferente` | Cadastros não regularizados sem colaboradora atribuída |
| `contratos_identificados` | `honorarios_contratos` com status fora de cancelado/encerrado/rescindido |
| `contratos_sem_encaminhamento` | Contratos acima sem `processo_id` **e** sem caso vinculado |
| `casos_ativos` | Casos fora de `protocolado`/`encerrado` |
| `casos_documentacao_pendente` | Ativos em `documentacao_pendente` ou motivo `documentacao_incompleta` |
| `casos_sem_responsavel` | Ativos sem responsável (deve ser 0 pela restrição) |
| `casos_sem_atualizacao` | Ativos com `atualizado_em` há mais de 7 dias |
| `casos_acompanhamento_vencido` | Ativos com `data_acompanhamento` < hoje |
| `casos_risco` | Ativos com `risco_juridico` |
| `casos_prontos_protocolo` | Etapa `pronto_protocolo` |
| `por_conferente` | Por colaboradora: total do lote, regularizados, com pendência |

## Lista — `mutirao_contratos_sem_encaminhamento(_limite, _deslocamento)`

Migration `20261206230000_juris_one_contratos_sem_encaminhamento.sql` (depende da anterior).
Mesmo critério do indicador `contratos_sem_encaminhamento`. Devolve só identificação (contrato,
cliente, tipo, assinatura, status, total) — sem valores financeiros. Paginada (máx. 200 por
chamada). Exige gestora ou interna ativa com `clientes:visualizar`.

## Testes de banco

`node tests/juris-one/preprocessual-sql.mjs` — Postgres WASM isolado (PGlite) com stubs mínimos
das tabelas existentes. Cobre restrições, RLS por perfil, imutabilidade do histórico, protocolo
sem duplicidade, mutirão e indicadores. Roda no CI.
