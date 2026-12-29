// Banco PostgreSQL WASM isolado (PGlite): não acessa nem altera o projeto Supabase.
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
const gestora = "00000000-0000-4000-8000-000000000001", outra = "00000000-0000-4000-8000-000000000002";
const um = async (q) => Object.values((await db.query(q)).rows[0])[0];
const como = async (papel, user, f) => { await db.exec(`SET ROLE ${papel}; SELECT set_config('request.jwt.claim.sub','${user}',false);`); try { return await f(); } finally { await db.exec("RESET ROLE"); } };
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
  GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
  CREATE FUNCTION public.is_gestor(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT $1 = '${gestora}'::uuid $$;`);
const sql = await readFile("supabase/migrations/20261229150000_agente_atendimento.sql", "utf8");
await db.exec(sql); await db.exec(sql); // reaplicável
const reservar = (custo, teto, agente = "a1") => um(`SELECT public.agente_atendimento_reservar('${gestora}','${agente}','m',${custo},${teto})`);

await como("service_role", gestora, async () => {
  await db.exec(`INSERT INTO public.agente_atendimento_config(config) VALUES ('{"versao":1}'),('{"versao":1,"n":2}')`);
  assert.equal(await um(`SELECT config->>'n' FROM public.agente_atendimento_config ORDER BY id DESC LIMIT 1`), "2", "vale a última versão");
  await assert.rejects(db.exec(`INSERT INTO public.agente_atendimento_config(config) VALUES ('[]')`));
  const id = await reservar(6, 10); assert.ok(id);
  assert.equal(await reservar(6, 10), null, "a segunda passaria do limite");
  assert.ok(await reservar(6, 10, "a2"), "o limite é de cada agente");
  assert.equal(await um(`SELECT public.agente_atendimento_confirmar('${id}',100,20,0.5,'ok')`), true);
  assert.equal(await um(`SELECT public.agente_atendimento_confirmar('${id}',1,1,0,'ok')`), false, "não confirma duas vezes");
  assert.equal(Number(await um(`SELECT public.agente_atendimento_gasto_mes('a1')`)), 0.5);
  assert.ok(await reservar(6, 10), "a sobra da reserva volta");
  assert.equal(await reservar(1, 0), null, "limite zero bloqueia");
});
const linhas = `SELECT count(*)::int FROM public.agente_atendimento_config`;
assert.equal(await como("authenticated", gestora, () => um(linhas)), 2);
assert.equal(await como("authenticated", outra, () => um(linhas)), 0, "só a gestora lê");
for (const q of [`INSERT INTO public.agente_atendimento_config(config) VALUES ('{}')`, `UPDATE public.agente_atendimento_uso SET custo_reais=0`, `SELECT public.agente_atendimento_reservar('${gestora}','a1','m',1,10)`])
  await assert.rejects(como("authenticated", gestora, () => db.exec(q)), /permission denied/);
await assert.rejects(como("anon", outra, () => db.exec(linhas)), /permission denied/);
console.log("agente de atendimento: banco ok");
process.exit(0);
