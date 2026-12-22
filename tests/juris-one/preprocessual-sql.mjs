// Banco PostgreSQL WASM isolado (PGlite): não acessa nem altera o projeto Supabase.
// Valida a migration da Central Pré-processual e da Operação Escritório em Dia.
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const db = new PGlite();
const gestora = "00000000-0000-4000-8000-000000000001";
const advogada = "00000000-0000-4000-8000-000000000002";
const estagiaria = "00000000-0000-4000-8000-000000000003"; // só visualiza clientes
const externo = "00000000-0000-4000-8000-000000000009"; // parceiro/cliente: sem acesso
const cliA = "10000000-0000-4000-8000-000000000001";
const cliB = "10000000-0000-4000-8000-000000000002";
const contrato = "40000000-0000-4000-8000-000000000001";
const servico = "50000000-0000-4000-8000-000000000001";

async function as(user, fn) {
  await db.exec(`SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', '${user}', false);`);
  try { return await fn(); } finally { await db.exec(`RESET ROLE;`); }
}
async function rejects(promise, pattern, msg) {
  await assert.rejects(promise, (e) => pattern.test(String(e.message)), msg);
}

try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA public, auth TO authenticated;
    CREATE TYPE public.modulo AS ENUM ('clientes','processos','controladoria');
    CREATE TYPE public.acao_permissao AS ENUM ('visualizar','criar','editar','excluir','exportar');
    CREATE TYPE public.tipo_processo AS ENUM ('judicial','administrativo');
    CREATE TABLE public.profiles(id uuid PRIMARY KEY, ativo boolean DEFAULT true);
    INSERT INTO public.profiles(id) VALUES ('${gestora}'),('${advogada}'),('${estagiaria}'),('${externo}');
    CREATE FUNCTION public.is_gestor(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT $1 = '${gestora}'::uuid $$;
    CREATE FUNCTION public.is_interno_ativo(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT $1 IN ('${gestora}'::uuid,'${advogada}'::uuid,'${estagiaria}'::uuid) $$;
    CREATE FUNCTION public.has_permission(u uuid, m public.modulo, a public.acao_permissao) RETURNS boolean LANGUAGE sql AS $$
      SELECT u = '${gestora}'::uuid OR u = '${advogada}'::uuid OR (u = '${estagiaria}'::uuid AND m = 'clientes' AND a = 'visualizar') $$;
    CREATE TABLE public.clientes(id uuid PRIMARY KEY, nome text, ativo boolean DEFAULT true, cpf_cnpj text);
    INSERT INTO public.clientes VALUES ('${cliA}','Cliente A',true,NULL),('${cliB}','Cliente B',true,NULL);
    CREATE TABLE public.honorarios_contratos(id uuid PRIMARY KEY, cliente_id uuid, processo_id uuid, status text DEFAULT 'ativo', tipo text DEFAULT 'fixo', data_assinatura date);
    INSERT INTO public.honorarios_contratos VALUES ('${contrato}','${cliA}',NULL,'ativo');
    CREATE TABLE public.cliente_atendimentos(id uuid PRIMARY KEY);
    CREATE TABLE public.catalogo_servicos(id uuid PRIMARY KEY);
    INSERT INTO public.catalogo_servicos VALUES ('${servico}');
    CREATE TABLE public.catalogo_servico_documentos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), servico_id uuid, nome text, obrigatorio boolean DEFAULT true, ordem int DEFAULT 0);
    INSERT INTO public.catalogo_servico_documentos(servico_id,nome,ordem) VALUES ('${servico}','RG e CPF',1),('${servico}','Laudo médico',2);
    CREATE TABLE public.processos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cliente_id uuid NOT NULL, numero_cnj text, numero_cnj_limpo text,
      tipo public.tipo_processo NOT NULL DEFAULT 'judicial', area_direito text, tipo_acao text, responsavel_id uuid, data_distribuicao date,
      criado_por uuid, criado_em timestamptz DEFAULT now());
    CREATE TABLE public.controladoria_itens(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), titulo text, cliente_id uuid, processo_id uuid);
    GRANT SELECT ON public.clientes, public.processos TO authenticated;
  `);
  await db.exec(await readFile("supabase/migrations/20261206210000_juris_one_preprocessual_mutirao.sql", "utf8"));
  await db.exec(await readFile("supabase/migrations/20261206230000_juris_one_contratos_sem_encaminhamento.sql", "utf8"));
  // Reaplicar não pode falhar (migration idempotente).
  await db.exec(await readFile("supabase/migrations/20261206210000_juris_one_preprocessual_mutirao.sql", "utf8"));

  // --- Contratos sem encaminhamento: antes de existir caso, o contrato aparece na lista
  const { rows: semEnc } = await as(estagiaria, () => db.query(`SELECT * FROM mutirao_contratos_sem_encaminhamento()`));
  assert.equal(semEnc.length, 1); assert.equal(semEnc[0].cliente_nome, "Cliente A"); assert.equal(Number(semEnc[0].total), 1);
  await as(externo, () => rejects(db.query(`SELECT * FROM mutirao_contratos_sem_encaminhamento()`), /Sem permissão/));

  // --- Regra: caso ativo exige responsável, próxima providência e data de acompanhamento
  await as(advogada, () => rejects(
    db.query(`INSERT INTO casos_juridicos(cliente_id,titulo,area,tipo_acao,data_contratacao) VALUES ($1,'BPC','previdenciario','BPC/LOAS','2026-11-01')`, [cliA]),
    /casos_em_andamento_completos/, "caso sem responsável deve ser recusado"));

  const { rows: [caso] } = await as(advogada, () => db.query(
    `INSERT INTO casos_juridicos(cliente_id,contrato_id,servico_id,titulo,area,tipo_acao,data_contratacao,responsavel_id,proxima_providencia,data_acompanhamento)
     VALUES ($1,$2,$3,'BPC idoso','previdenciario','BPC/LOAS','2026-11-01',$4,'Cobrar laudo','2026-12-08') RETURNING id, criado_por`,
    [cliA, contrato, servico, advogada]));
  assert.equal(caso.criado_por, advogada);

  // Estagiária com apenas "clientes:visualizar" lê, mas não cria/edita.
  const { rows: vis } = await as(estagiaria, () => db.query(`SELECT id FROM casos_juridicos`));
  assert.equal(vis.length, 1, "estagiária deve visualizar casos");
  await as(estagiaria, () => rejects(
    db.query(`INSERT INTO casos_juridicos(cliente_id,titulo,area,tipo_acao,data_contratacao,responsavel_id,proxima_providencia,data_acompanhamento) VALUES ($1,'x','a','b','2026-11-01',$2,'p','2026-12-08')`, [cliA, estagiaria]),
    /row-level security/, "estagiária não cria casos"));
  const upd = await as(estagiaria, () => db.query(`UPDATE casos_juridicos SET etapa='onboarding' RETURNING id`));
  assert.equal(upd.rows.length, 0, "estagiária não edita casos");
  const { rows: ext } = await as(externo, () => db.query(`SELECT id FROM casos_juridicos`));
  assert.equal(ext.length, 0, "usuário externo não vê casos");

  // Checklist a partir do catálogo, idempotente.
  const { rows: [{ n1 }] } = await as(advogada, () => db.query(`SELECT casos_aplicar_checklist_servico($1) AS n1`, [caso.id]));
  const { rows: [{ n2 }] } = await as(advogada, () => db.query(`SELECT casos_aplicar_checklist_servico($1) AS n2`, [caso.id]));
  assert.equal(n1, 2); assert.equal(n2, 0);
  await as(advogada, () => db.query(`UPDATE casos_checklist SET concluido = true WHERE descricao = 'RG e CPF'`));
  const { rows: [ck] } = await db.query(`SELECT concluido_por, concluido_em FROM casos_checklist WHERE descricao='RG e CPF'`);
  assert.equal(ck.concluido_por, advogada); assert.ok(ck.concluido_em);

  // Suspensão exige justificativa; histórico registra etapa.
  await as(advogada, () => rejects(db.query(`UPDATE casos_juridicos SET etapa='suspenso' WHERE id=$1`, [caso.id]), /casos_suspensao_justificada/));
  await as(advogada, () => db.query(`UPDATE casos_juridicos SET etapa='documentacao_pendente', motivo_pendencia='laudo_medico_pendente', pendencia_origem='cliente' WHERE id=$1`, [caso.id]));
  const { rows: hist } = await db.query(`SELECT tipo, descricao FROM casos_historico WHERE caso_id=$1 ORDER BY criado_em`, [caso.id]);
  assert.ok(hist.some((h) => h.tipo === "criacao"));
  assert.ok(hist.some((h) => h.tipo === "etapa" && /documentacao_pendente/.test(h.descricao)));
  assert.ok(hist.some((h) => h.tipo === "checklist"));

  // Histórico é imutável para usuários; notas só em nome próprio.
  await as(advogada, () => db.query(`INSERT INTO casos_historico(caso_id,autor_id,tipo,descricao) VALUES ($1,$2,'nota','Cliente ligou')`, [caso.id, advogada]));
  await as(advogada, () => rejects(db.query(`INSERT INTO casos_historico(caso_id,autor_id,tipo,descricao) VALUES ($1,$2,'nota','x')`, [caso.id, gestora]), /row-level security/));
  await as(advogada, () => rejects(db.query(`UPDATE casos_historico SET descricao='editado'`), /permission denied|row-level/));
  const del = await as(advogada, () => db.query(`DELETE FROM casos_juridicos WHERE id=$1 RETURNING id`, [caso.id]));
  assert.equal(del.rows.length, 0, "somente gestora exclui casos");

  // Tarefa ligada ao caso.
  await db.query(`INSERT INTO controladoria_itens(titulo,cliente_id,caso_id) VALUES ('Cobrar laudo',$1,$2)`, [cliA, caso.id]);

  // Processo existente de OUTRO cliente com o mesmo número: deve bloquear.
  await db.query(`INSERT INTO processos(cliente_id,numero_cnj,numero_cnj_limpo) VALUES ($1,'0001111-22.2026.8.11.0041','00011112220268110041')`, [cliB]);
  await as(advogada, () => rejects(db.query(`SELECT protocolar_caso($1,'0001111-22.2026.8.11.0041')`, [caso.id]), /outro cliente/));

  // Protocolo novo: cria processo, move caso, liga tarefas; repetir é idempotente.
  const { rows: [{ p1 }] } = await as(advogada, () => db.query(`SELECT protocolar_caso($1,'5000123-45.2026.4.01.3600','judicial','2026-12-06') AS p1`, [caso.id]));
  const { rows: [{ p2 }] } = await as(advogada, () => db.query(`SELECT protocolar_caso($1,'5000123-45.2026.4.01.3600') AS p2`, [caso.id]));
  assert.equal(p1, p2);
  const { rows: [{ n }] } = await db.query(`SELECT count(*)::int AS n FROM processos WHERE numero_cnj_limpo='50001234520264013600'`);
  assert.equal(n, 1, "não duplica processo");
  const { rows: [c2] } = await db.query(`SELECT etapa, processo_id, motivo_pendencia FROM casos_juridicos WHERE id=$1`, [caso.id]);
  assert.equal(c2.etapa, "protocolado"); assert.equal(c2.processo_id, p1); assert.equal(c2.motivo_pendencia, null);
  const { rows: [t] } = await db.query(`SELECT processo_id FROM controladoria_itens WHERE caso_id=$1`, [caso.id]);
  assert.equal(t.processo_id, p1);
  await as(estagiaria, () => rejects(db.query(`SELECT protocolar_caso($1,'1')`, [caso.id]), /Sem permissão/));

  // Segundo caso reaproveita processo já existente do mesmo cliente.
  await db.query(`INSERT INTO processos(cliente_id,numero_cnj,numero_cnj_limpo) VALUES ($1,'0009999-00.2025.8.11.0001','00099990020258110001')`, [cliA]);
  const { rows: [caso2] } = await as(advogada, () => db.query(
    `INSERT INTO casos_juridicos(cliente_id,titulo,area,tipo_acao,data_contratacao,responsavel_id,proxima_providencia,data_acompanhamento,risco_juridico)
     VALUES ($1,'Revisional','civil','Revisional','2026-10-01',$2,'Revisar','2026-12-01',true) RETURNING id`, [cliA, advogada]));
  const { rows: [{ p3 }] } = await as(advogada, () => db.query(`SELECT protocolar_caso($1,'0009999-00.2025.8.11.0001') AS p3`, [caso2.id]));
  const { rows: [{ total }] } = await db.query(`SELECT count(*)::int AS total FROM processos`);
  assert.equal(total, 3, "reaproveita processo do mesmo cliente");
  assert.ok(p3);

  // ---------------- Mutirão ----------------
  await as(advogada, () => rejects(db.query(`SELECT mutirao_distribuir_lote(ARRAY[$1]::uuid[], $2, 'Lote 1')`, [cliA, advogada]), /Somente a gestão/));
  const { rows: [{ q }] } = await as(gestora, () => db.query(`SELECT mutirao_distribuir_lote(ARRAY[$1,$2]::uuid[], $3, 'Lote 1') AS q`, [cliA, cliB, estagiaria]));
  assert.equal(q, 2);
  // Visualizar não altera situação.
  const { rows: m0 } = await as(estagiaria, () => db.query(`SELECT situacao FROM mutirao_conferencias ORDER BY cliente_id`));
  assert.deepEqual(m0.map((r) => r.situacao), ["nao_conferido", "nao_conferido"]);
  // Estagiária sem "clientes:editar" não altera situação; advogada sim.
  await as(estagiaria, () => rejects(db.query(`SELECT mutirao_definir_situacao($1,'regularizado')`, [cliA]), /Sem permissão/));
  await as(advogada, () => rejects(db.query(`SELECT mutirao_definir_situacao($1,'pendencia')`, [cliA]), /mutirao_pendencia_descrita/));
  await as(advogada, () => db.query(`SELECT mutirao_definir_situacao($1,'regularizado')`, [cliA]));
  await as(advogada, () => db.query(`SELECT mutirao_definir_situacao($1,'pendencia','Falta CPF do representante')`, [cliB]));
  await as(advogada, () => rejects(db.query(`INSERT INTO mutirao_conferencias(cliente_id) VALUES ($1)`, [cliA]), /permission denied/));
  const { rows: [mA] } = await db.query(`SELECT situacao, regularizado_por, conferente_id, lote FROM mutirao_conferencias WHERE cliente_id=$1`, [cliA]);
  assert.equal(mA.situacao, "regularizado"); assert.equal(mA.regularizado_por, advogada);
  assert.equal(mA.conferente_id, estagiaria, "conferente do lote é preservado"); assert.equal(mA.lote, "Lote 1");
  const { rows: [{ ev }] } = await db.query(`SELECT count(*)::int AS ev FROM mutirao_eventos`);
  assert.equal(ev, 4);

  const { rows: semEnc2 } = await as(estagiaria, () => db.query(`SELECT * FROM mutirao_contratos_sem_encaminhamento()`));
  assert.equal(semEnc2.length, 0, "contrato com caso sai da lista");
  const { rows: [{ ind }] } = await as(estagiaria, () => db.query(`SELECT mutirao_indicadores() AS ind`));
  assert.equal(ind.total_clientes, 2);
  assert.equal(ind.regularizado, 1);
  assert.equal(ind.pendencia, 1);
  assert.equal(ind.percentual_regularizacao, 50);
  assert.equal(ind.contratos_identificados, 1);
  assert.equal(ind.contratos_sem_encaminhamento, 0, "contrato com caso vinculado já foi encaminhado");
  assert.equal(ind.casos_protocolados, 2);
  assert.equal(ind.por_conferente[0].total, 2);
  await as(externo, () => rejects(db.query(`SELECT mutirao_indicadores()`), /Sem permissão/));
  // View de trabalho: respeita RLS de quem consulta e mostra não conferidos.
  await db.exec(`ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
    CREATE POLICY cli_internos ON public.clientes FOR SELECT TO authenticated USING (public.is_interno_ativo(auth.uid()));
    INSERT INTO public.clientes VALUES ('10000000-0000-4000-8000-000000000003','Cliente C',true,NULL);`);
  const { rows: vw } = await as(estagiaria, () => db.query(`SELECT nome, situacao FROM mutirao_clientes ORDER BY nome`));
  assert.deepEqual(vw.map((r) => r.situacao), ["regularizado", "pendencia", "nao_conferido"]);
  const { rows: vwExt } = await as(externo, () => db.query(`SELECT * FROM mutirao_clientes`));
  assert.equal(vwExt.length, 0, "externo não vê clientes pela view");


  console.log("Juris One — pré-processual e mutirão: todas as verificações passaram.");
} finally {
  await db.close();
}
