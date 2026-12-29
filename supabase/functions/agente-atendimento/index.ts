import { createClient } from "npm:@supabase/supabase-js@2.104.1";
import { custoReais, pedidoIA, textoDaIA, validarConfig, validarLeitura, VERSAO_AGENTES, type Atendimento, type Contexto, type TeseAgente } from "../_shared/agente-atendimento.ts";

/**
 * Agente de atendimento, lado do servidor. Só a gestora chama e só para ENSAIAR:
 * não existe aqui nenhum caminho que mande mensagem, proposta ou contrato a alguém.
 * Segredos lidos do cofre do Supabase, nunca devolvidos: OPENAI_API_KEY.
 */
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...cors, "Content-Type": "application/json" } });
const texto = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const SAIDA_MAX = 1200;

function contexto(b: Record<string, unknown>): Contexto {
  const { agentes: [agente], roteiros } = validarConfig({ versao: VERSAO_AGENTES, agentes: [b.agente], roteiros: b.roteiros });
  const teses = b.teses as TeseAgente[];
  if (!Array.isArray(teses) || !teses.length || teses.length > 60 || !teses.every((t) => t && texto(t.id, 80) && texto(t.nome, 200) && texto(t.palavras, 2000) && Array.isArray(t.perguntas) && t.perguntas.length <= 40 && t.perguntas.every((p) => p && texto(p.id, 80) && texto(p.texto, 1000)))) throw new Error("Teses inválidas");
  return { agente, teses, roteiros };
}
function andamento(x: unknown, c: Contexto): Atendimento {
  const at = x as Atendimento;
  if (!at || typeof at !== "object" || !Array.isArray(at.falas) || at.falas.length > 400 || !at.falas.every((f) => f && ["pessoa", "agente", "sistema"].includes(f.de) && texto(f.texto, 5000))) throw new Error("Conversa inválida");
  if (at.teseId !== null && !c.teses.some((t) => t.id === at.teseId)) throw new Error("Tese inválida");
  return at;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: auth, error: semSessao } = await db.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /i, ""));
    if (semSessao || !auth.user) return json({ error: "Sessão inválida" }, 401);
    const [interno, gestor] = await Promise.all([db.rpc("is_interno_ativo", { _user_id: auth.user.id }), db.rpc("is_gestor", { _user_id: auth.user.id })]);
    if (interno.error || gestor.error || interno.data !== true || gestor.data !== true) return json({ error: "Só a gestora configura a agente." }, 403);

    const cru = await req.text();
    if (cru.length > 400_000) return json({ error: "Pedido muito grande" }, 413);
    let b: Record<string, unknown>;
    try { b = JSON.parse(cru); } catch { return json({ error: "Pedido inválido" }, 400); }
    if (!b || typeof b !== "object" || Array.isArray(b)) return json({ error: "Pedido inválido" }, 400);
    const chave = Deno.env.get("OPENAI_API_KEY");

    if (b.acao === "situacao") {
      const gasto = await db.rpc("agente_atendimento_gasto_mes");
      return json({
        banco: !gasto.error, openai: !!chave, gastoMes: Number(gasto.data ?? 0),
        whatsapp: ["META_WHATSAPP_ACCESS_TOKEN", "META_WHATSAPP_APP_SECRET", "META_WHATSAPP_VERIFY_TOKEN"].every((n) => !!Deno.env.get(n)),
        zapsign: !!Deno.env.get("ZAPSIGN_PRODUCTION_TOKEN") && Deno.env.get("ZAPSIGN_PRODUCTION_ENABLED") === "true",
      });
    }
    if (b.acao === "ler") {
      const { data, error } = await db.from("agente_atendimento_config").select("config").order("id", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return json({ config: data?.config ?? null });
    }
    if (b.acao === "guardar") {
      let config;
      try { config = validarConfig(b.config); } catch (e) { return json({ error: (e as Error).message }, 400); }
      // Cada vez que guarda vira uma versão nova: a anterior nunca é apagada.
      const { error } = await db.from("agente_atendimento_config").insert({ config, criado_por: auth.user.id });
      if (error) throw error;
      return json({ ok: true });
    }
    if (b.acao !== "ensaiar") return json({ error: "Ação inválida" }, 400);

    let c: Contexto, at: Atendimento;
    try { c = contexto(b); at = andamento(b.atendimento, c); } catch (e) { return json({ error: (e as Error).message }, 400); }
    if (!texto(b.texto, 3000) || !b.texto.trim()) return json({ error: "Escreva uma mensagem de até 3.000 letras." }, 400);
    if (!chave) return json({ error: "A chave da OpenAI ainda não está no cofre do Supabase." }, 409);

    const pedido = pedidoIA(c, at, b.texto), corpo = JSON.stringify(pedido);
    // Reserva o custo máximo antes de chamar: duas mensagens ao mesmo tempo não furam o limite do mês.
    const reserva = await db.rpc("agente_atendimento_reservar", {
      _usuario: auth.user.id, _agente: c.agente.id, _modelo: c.agente.modelo, _custo_max: custoReais(c.agente.modelo, Math.ceil(corpo.length / 2), SAIDA_MAX), _teto: c.agente.tetoMes,
    });
    if (reserva.error) throw reserva.error;
    if (!reserva.data) return json({ error: "O limite do mês desta agente acabou." }, 409);
    const fechar = (entrada: number, saida: number, situacao: string) => db.rpc("agente_atendimento_confirmar", { _id: reserva.data, _entrada: entrada, _saida: saida, _custo: custoReais(c.agente.modelo, entrada, saida), _situacao: situacao });

    const r = await fetch("https://api.openai.com/v1/responses", { method: "POST", redirect: "error", signal: AbortSignal.timeout(45_000), headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" }, body: corpo });
    if (!r.ok) {
      await fechar(0, 0, "falha");
      return json({ error: r.status === 401 ? "A OpenAI não aceitou a chave." : r.status === 429 ? "A OpenAI recusou por limite ou falta de crédito." : r.status === 404 ? "A sua conta da OpenAI não tem acesso a este modelo." : "A OpenAI não respondeu agora." }, 502);
    }
    const ia = await r.json();
    await fechar(Number(ia.usage?.input_tokens ?? 0), Number(ia.usage?.output_tokens ?? 0), "ok");
    try { return json({ leitura: validarLeitura(JSON.parse(textoDaIA(ia)), c) }); }
    catch { return json({ error: "Não consegui entender a resposta da IA. Tente de novo." }, 502); }
  } catch (e) {
    // Só o tipo do erro vai para o registro: nada da conversa.
    console.error("agente-atendimento", (e as { code?: string; name?: string }).code ?? (e as Error).name);
    return json({ error: "Não deu certo agora. Tente de novo em instantes." }, 500);
  }
});
