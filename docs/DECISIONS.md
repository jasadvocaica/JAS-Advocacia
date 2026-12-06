# Decisões técnicas (ADR resumido)

## D-001 — Evoluir o sistema existente em vez de reescrever (06/12/2026)
**Contexto:** ~128 mil linhas, ~296 migrations, ~70 Edge Functions, dados reais, prazo de 1 dia para o mutirão.
**Decisão:** manter React + Supabase; reconstruir a experiência por módulos novos e simplificação de menu.
**Consequência:** zero migração de dados; risco baixo; dívida técnica tratada incrementalmente.

## D-002 — Caso pré-processual como entidade própria (`casos_juridicos`)
**Contexto:** não havia entidade para "contratado e ainda não encaminhado"; `cliente_atendimentos`
é triagem e `controladoria_itens` são tarefas.
**Decisão:** tabela nova ligada a cliente/contrato/serviço/processo; tarefas continuam na central
única (`controladoria_itens.caso_id`). Regras obrigatórias (responsável, próxima providência,
acompanhamento) garantidas por CHECK no banco, não só na tela.

## D-003 — Protocolo por RPC idempotente
**Decisão:** `protocolar_caso` vincula a processo existente do mesmo cliente ou cria um novo;
bloqueia número de outro cliente. Evita duplicidade e preserva histórico.

## D-004 — Checklists configuráveis reaproveitam o catálogo de serviços
**Decisão:** usar `catalogo_servico_documentos` (já mantido pela gestora) como modelo do checklist,
copiado para o caso. Itens manuais permitidos.

## D-005 — Mutirão com escrita só via RPC e trilha de eventos
**Decisão:** sem política de INSERT/UPDATE direto em `mutirao_conferencias`; mudanças só por
`mutirao_definir_situacao`/`mutirao_distribuir_lote`, que registram `mutirao_eventos`.
Garante que "abrir/visualizar" nunca regulariza.

## D-006 — Permissão de casos derivada de módulos existentes
**Decisão:** não criar valor novo no enum `modulo` (exigiria mudar telas de permissão). Acesso a
casos deriva de `clientes`/`controladoria` (e leitura via `processos`). Revisar se a gestora quiser
um módulo separado.

## D-007 — Editor profissional (Fase 5): avaliar ONLYOFFICE antes de evoluir o TipTap
Pendente de avaliação de licença (AGPL Community × Docs Enterprise), hospedagem e custo. Não
desenvolver editor completo do zero.
