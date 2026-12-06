# Implantação — Juris One

## Onde roda

- **Site:** Hostinger (Apache) em `https://app.julianaaraujoadvocacia.com` — arquivos estáticos do
  `npm run build`, com `public/.htaccess` (fallback SPA e cache). O app da Hostinger está conectado
  ao repositório GitHub (abre PRs automáticos de segurança). **A confirmar no hPanel:** se o deploy
  é automático a partir da `main` (o histórico indica que sim). Até confirmar, trate todo merge na
  `main` como publicação em produção.
- `vercel.json` existe por histórico; não há evidência de uso atual.
- **Banco e funções:** Supabase, projeto `mzwnljgujheumdslkloc`.

## Branches

- `main` = produção. Não commitar direto; usar PR com CI verde (`quality.yml`).
- Proteção da `main`: **não foi possível verificar** pelo agente (sem permissão de administração).
  Recomendado no GitHub → Settings → Branches: exigir PR e o check "Qualidade".

## Ordem segura para publicar a Fase 2 (pré-processual + mutirão)

O frontend novo **tolera** a ausência das tabelas (mostra "Módulo aguardando ativação"), então a
ordem não quebra nada, mas o recomendado é:

1. **Backup verificável do banco** (antes de qualquer migration):
   - Supabase → Database → Backups: confirme que existe backup do dia (planos pagos têm diário/PITR).
   - Além disso, exporte um dump lógico local:
     ```bash
     npx supabase login
     npx supabase link --project-ref mzwnljgujheumdslkloc
     npx supabase db dump -f backup-2026-12-06-schema.sql
     npx supabase db dump --data-only -f backup-2026-12-06-dados.sql
     ```
   - **Teste de restauração:** restaure o dump num Postgres local/descartável e confira contagens de
     `clientes`, `processos`, `honorarios_contratos`, `controladoria_itens`.
   - Guarde os arquivos fora do GitHub (contêm dados pessoais — LGPD).
2. **Aplicar a migration** `supabase/migrations/20261206210000_juris_one_preprocessual_mutirao.sql`:
   - Supabase → SQL Editor → colar o arquivo inteiro → Run. (É aditiva e reaplicável.)
   - ou `npx supabase db push` (aplica também migrations pendentes — confira a lista antes).
   - **Depois**, aplicar também `supabase/migrations/20261206230000_juris_one_contratos_sem_encaminhamento.sql`
     (lista de contratos sem encaminhamento; aditiva, só cria uma função).
3. **Conferir** no SQL Editor:
   ```sql
   select count(*) from public.casos_juridicos;            -- 0
   select public.mutirao_indicadores();                    -- deve falhar sem sessão ("Sem permissão")
   select count(*) from public.mutirao_clientes;           -- = total de clientes
   ```
4. **Publicar o site:** merge do PR na `main` (ou upload do `dist/` no hPanel).
5. **Validar em produção** com uma usuária real: abrir `/pre-processual`, cadastrar um caso de
   teste interno, abrir `/escritorio-em-dia`, marcar um cadastro. Excluir o caso de teste (gestora).

## Reverter

- Frontend: reverter o merge na `main`.
- Banco: as estruturas novas podem ser mantidas sem efeito. Remoção (destrutiva) só com autorização:
  `drop view mutirao_clientes; drop table mutirao_eventos, mutirao_conferencias, casos_historico,
  casos_checklist cascade; alter table controladoria_itens drop column caso_id; drop table casos_juridicos;`
  e as funções `protocolar_caso`, `casos_aplicar_checklist_servico`, `mutirao_*`, `pode_acessar_casos`.

## Variáveis de ambiente do frontend

`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_APP_URL`, `VITE_BIA_ENABLED=false`.
Segredos de integrações ficam somente em Supabase → Edge Functions → Secrets.
