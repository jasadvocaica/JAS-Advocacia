// Teste de interface com Supabase SIMULADO (dados sintéticos). Não acessa o projeto real.
// Uso: npm run build && npx vite preview --port 4173 --host 127.0.0.1 &  node tests/juris-one/interface.cjs
const { chromium } = require("playwright");
const assert = require("assert/strict");
const fs = require("fs");

const BASE = process.env.JAS_UI_BASE ?? "http://127.0.0.1:4173";
const OUT = process.env.JAS_UI_OUT ?? "/tmp/juris-one-ui";
fs.mkdirSync(OUT, { recursive: true });

let pagina;
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const uid = "11111111-1111-4111-8111-111111111111";
  const estag = "11111111-1111-4111-8111-111111111112";
  const now = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  const ontem = iso(new Date(now.getTime() - 86400000));
  const amanha = iso(new Date(now.getTime() + 86400000));
  const user = { id: uid, aud: "authenticated", role: "authenticated", email: "ui@example.invalid", user_metadata: { nome: "Gestora Teste" }, app_metadata: { provider: "email" }, created_at: now.toISOString() };
  const perfis = [
    { id: uid, nome: "Gestora Teste", email: user.email, ativo: true, tipo_portal: "interno" },
    { id: estag, nome: "Estagiária Teste", email: "e@example.invalid", ativo: true, tipo_portal: "interno" },
  ];
  const caso = (id, nome, etapa, extra = {}) => ({
    id, cliente_id: "c-" + id, contrato_id: null, servico_id: null, processo_id: null, titulo: "BPC/LOAS", area: "Previdenciário",
    tipo_acao: "BPC/LOAS", data_contratacao: "2026-11-01", responsavel_id: uid, etapa, motivo_pendencia: null, pendencia_origem: null,
    documentos_faltantes: null, ultimo_contato: null, proxima_providencia: "Cobrar laudo médico", data_acompanhamento: amanha,
    prazo_interno: null, risco_juridico: false, riscos: null, justificativa_suspensao: null, motivo_encerramento: null,
    protocolado_em: null, protocolo_numero: null, observacoes: null, criado_em: now.toISOString(), atualizado_em: now.toISOString(),
    clientes: { nome, cpf_cnpj: "12345678900" }, ...extra,
  });
  const casos = [
    caso("a1", "Maria Sintética", "documentacao_pendente", { motivo_pendencia: "laudo_medico_pendente", pendencia_origem: "cliente", data_acompanhamento: ontem }),
    caso("a2", "João Sintético", "elaboracao", { risco_juridico: true, riscos: "Prescrição em 60 dias" }),
    caso("a3", "Ana Sintética", "pronto_protocolo"),
  ];
  const rpcs = [];
  const inseridos = [];
  const atualizados = [];

  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(({ user, uid }) => {
    const enc = (o) => btoa(JSON.stringify(o));
    const token = enc({ alg: "HS256", typ: "JWT" }) + "." + enc({ sub: uid, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 86400 }) + ".fake";
    localStorage.setItem("sb-mzwnljgujheumdslkloc-auth-token", JSON.stringify({ access_token: token, refresh_token: "fake", expires_at: Math.floor(Date.now() / 1000) + 86400, expires_in: 86400, token_type: "bearer", user }));
  }, { user, uid });
  await context.routeWebSocket("**/*.supabase.co/**", (ws) => ws.close());

  const page = await context.newPage();
  pagina = page;
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.hostname === "127.0.0.1") return route.continue();
    if (!url.hostname.endsWith(".supabase.co")) return route.abort();
    const path = url.pathname;
    const table = path.split("/").pop();
    const object = (req.headers().accept ?? "").includes("object+json");
    let result = [];
    let headers = { "access-control-allow-origin": "*", "access-control-expose-headers": "content-range" };
    if (path.startsWith("/auth/")) result = user;
    else if (table === "profiles") {
      const f = url.searchParams.get("id");
      const lista = f?.startsWith("eq.") ? perfis.filter((x) => x.id === f.slice(3)) : perfis;
      result = object ? lista[0] ?? null : lista;
    }
    else if (table === "user_roles") {
      const todos = [{ user_id: uid, role: "gestor" }, { user_id: estag, role: "estagiario" }];
      const filtro = url.searchParams.get("user_id");
      result = filtro?.startsWith("eq.") ? todos.filter((r) => r.user_id === filtro.slice(3)) : todos;
    }
    else if (table === "casos_juridicos") {
      if (req.method() === "POST") { const b = req.postDataJSON(); inseridos.push(b); result = { id: "novo-1" }; }
      else if (req.method() === "PATCH") { atualizados.push(req.postDataJSON()); result = []; }
      else if (url.searchParams.get("id")) result = object ? casos[0] : [casos[0]];
      else result = casos;
      headers["content-range"] = `0-${casos.length - 1}/${casos.length}`;
    } else if (table === "casos_checklist") result = [{ id: "k1", descricao: "RG e CPF", concluido: true, obrigatorio: true, ordem: 1 }, { id: "k2", descricao: "Laudo médico", concluido: false, obrigatorio: true, ordem: 2 }];
    else if (table === "casos_historico") result = [{ id: "h1", tipo: "criacao", descricao: "Caso registrado na etapa contrato_fechado", criado_em: now.toISOString(), autor_id: uid }];
    else if (table === "mutirao_indicadores") {
      rpcs.push(table);
      result = { total_clientes: 120, nao_conferido: 80, em_conferencia: 10, regularizado: 25, pendencia: 4, aguardando_gestora: 1, sem_conferente: 60,
        contratos_identificados: 90, contratos_sem_encaminhamento: 14, casos_total: 3, casos_ativos: 3, casos_documentacao_pendente: 1,
        casos_sem_responsavel: 0, casos_sem_atualizacao: 0, casos_acompanhamento_vencido: 1, casos_risco: 1, casos_prontos_protocolo: 1,
        casos_protocolados: 0, percentual_regularizacao: 20.8,
        por_conferente: [{ conferente_id: estag, total: 40, regularizados: 25, com_pendencia: 4 }], gerado_em: now.toISOString() };
    } else if (table === "mutirao_clientes") {
      result = [
        { cliente_id: "c-a1", nome: "Maria Sintética", cpf_cnpj: "12345678900", situacao: "nao_conferido", conferente_id: estag, lote: "Lote 1", observacao: null, atualizado_em: null },
        { cliente_id: "c-a2", nome: "João Sintético", cpf_cnpj: null, situacao: "pendencia", conferente_id: estag, lote: "Lote 1", observacao: "Falta comprovante de endereço", atualizado_em: null },
      ];
      headers["content-range"] = "0-1/2";
    } else if (table === "mutirao_contratos_sem_encaminhamento") {
      result = [
        { contrato_id: "k-1", cliente_id: "c-a4", cliente_nome: "Paulo Sintético", tipo: "fixo_parcelado", data_assinatura: "2026-09-10", status: "ativo", total: 2 },
        { contrato_id: "k-2", cliente_id: "c-a5", cliente_nome: "Rita Sintética", tipo: "exito", data_assinatura: "2026-10-02", status: "ativo", total: 2 },
      ];
    } else if (table === "clientes" && req.method() === "GET") {
      result = [
        { id: "c-a1", nome: "Maria Sintética", cpf_cnpj: "12345678900", email: "maria@example.invalid", telefones: [], whatsapp: "65999990001", ativo: true, status: "ativo", origem: "indicacao", nascimento: "1958-03-10", criado_em: now.toISOString(), advogado_responsavel_id: uid, estado: "MT", tipo_pessoa: "fisica" },
        { id: "c-a2", nome: "João Sintético", cpf_cnpj: "98765432100", email: null, telefones: [], whatsapp: "65999990002", ativo: true, status: "ativo", origem: "instagram", nascimento: "1971-07-22", criado_em: now.toISOString(), advogado_responsavel_id: uid, estado: "MT", tipo_pessoa: "fisica" },
        { id: "c-a3", nome: "Ana Sintética", cpf_cnpj: "11122233344", email: "ana@example.invalid", telefones: [], whatsapp: null, ativo: true, status: "ativo", origem: "site", nascimento: "1990-01-05", criado_em: now.toISOString(), advogado_responsavel_id: uid, estado: "SP", tipo_pessoa: "fisica" },
      ];
      const fid = url.searchParams.get("id");
      if (fid?.startsWith("eq.")) result = result.filter((c) => c.id === fid.slice(3));
      if (object) result = result[0] ?? null;
      headers["content-range"] = `0-${Math.max(0, (Array.isArray(result) ? result.length : 1) - 1)}/${Array.isArray(result) ? result.length : 1}`;
    } else if (path.includes("/rpc/")) { rpcs.push(table); result = table === "mutirao_distribuir_lote" ? 1 : null; }
    else if (object) result = null;
    await route.fulfill({ status: req.method() === "POST" && !path.includes("/rpc/") ? 201 : 200, contentType: "application/json", headers, body: JSON.stringify(result) });
  });

  // 1. Central pré-processual — lista
  await page.goto(`${BASE}/pre-processual`);
  await page.getByRole("heading", { name: "Central pré-processual" }).waitFor();
  await page.getByText("Maria Sintética").first().waitFor();
  assert.ok(await page.getByText("Laudo médico pendente").first().isVisible(), "motivo visível");
  assert.ok(await page.getByRole("link", { name: "Pré-processual" }).isVisible(), "item no menu");
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/01-preprocessual-lista.png`, fullPage: true });

  // 2. Kanban
  await page.getByRole("radio", { name: "Kanban" }).click();
  await page.getByRole("heading", { name: "Pronto para protocolo" }).waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/02-preprocessual-kanban.png`, fullPage: true });

  // 3. Ficha do caso
  await page.getByRole("button", { name: /Maria Sintética/ }).click();
  await page.getByText("Checklist").waitFor();
  await page.getByText("Acompanhamento vencido").first().waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/03-caso-ficha.png` });
  await page.getByRole("button", { name: "Confirmar protocolo" }).first().click();
  await page.getByLabel("Número do processo ou protocolo *").fill("5000123-45.2026.4.01.3600");
  await page.getByRole("dialog", { name: "Confirmar protocolo" }).getByRole("button", { name: "Confirmar protocolo" }).click();
  await page.waitForTimeout(300);
  assert.ok(rpcs.includes("protocolar_caso"), "protocolo chama RPC");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  // 4. Novo caso: validação impede salvar sem campos obrigatórios
  await page.goto(`${BASE}/pre-processual`);
  await page.getByRole("button", { name: "Novo caso" }).click();
  await page.getByRole("button", { name: "Registrar caso" }).click();
  await page.getByText("Todo caso precisa de responsável.").waitFor();
  assert.equal(inseridos.length, 0, "não envia formulário inválido");
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/04-novo-caso-validacao.png` });
  await page.keyboard.press("Escape");

  // 5. Escritório em Dia
  await page.goto(`${BASE}/escritorio-em-dia`);
  await page.getByText("Regularização geral").waitFor();
  await page.getByText("20.8%").waitFor();
  await page.getByText("Falta comprovante de endereço").waitFor();
  assert.ok(!rpcs.includes("mutirao_definir_situacao"), "visualizar não altera situação");
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/05-escritorio-em-dia.png`, fullPage: true });
  await page.getByRole("button", { name: "Regularizado" }).first().click();
  await page.waitForTimeout(300);
  assert.ok(rpcs.includes("mutirao_definir_situacao"), "marcar regularizado chama RPC");
  await page.getByRole("checkbox", { name: "Selecionar Maria Sintética" }).click();
  await page.getByRole("button", { name: "Distribuir lote" }).click();
  await page.getByRole("dialog").getByText("Distribuir lote de conferência").waitFor();

  // 5b. Contratos sem encaminhamento → registrar caso com cliente e contrato preenchidos
  await page.keyboard.press("Escape");
  await page.goto(`${BASE}/escritorio-em-dia`);
  await page.getByRole("button", { name: /Contratos sem encaminhamento/ }).click();
  await page.getByText("Paulo Sintético").waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/07-contratos-sem-encaminhamento.png` });
  await page.getByRole("button", { name: "Registrar caso" }).first().click();
  await page.getByRole("dialog", { name: "Novo caso contratado" }).getByText("Paulo Sintético").waitFor();
  await page.keyboard.press("Escape");

  // 5c. Atualização rápida do acompanhamento na ficha do caso
  await page.goto(`${BASE}/pre-processual?caso=a1`);
  await page.getByText("Atualizar acompanhamento").waitFor();
  await page.getByRole("button", { name: "+7 dias" }).click();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await page.waitForTimeout(300);
  assert.ok(atualizados.some((b) => b.data_acompanhamento && b.proxima_providencia), "atualização rápida envia providência e data");

  // 5d. Meu dia com os casos da pessoa
  await page.goto(`${BASE}/`);
  await page.getByText("Meus casos para acompanhar").waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/08-meu-dia.png`, fullPage: true });

  // 5e. Busca global encontra casos
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder(/Buscar/).last().fill("Silva, BPC");
  await page.getByText("Casos pré-processuais").waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/09-busca-global.png` });
  // Busca por CPF com pontuação: o cliente encontrado pelo servidor não pode ser escondido pelo filtro local.
  await page.getByPlaceholder(/Buscar/).last().fill("123.456.789-00");
  await page.getByRole("option", { name: /Maria Sintética/ }).first().waitFor();
  await page.keyboard.press("Escape");

  // 5f. Telas existentes, para visão geral
  await page.goto(`${BASE}/clientes`);
  await page.locator("text=Ana Sintética >> visible=true").first().waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/10-clientes.png`, fullPage: true });
  await page.goto(`${BASE}/clientes/c-a1`);
  await page.getByRole("tab", { name: "Casos" }).click();
  await page.getByText("Casos contratados").waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/11-ficha-cliente-casos.png`, fullPage: true });
  await page.goto(`${BASE}/controladoria`);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/12-controladoria.png`, fullPage: true });

  // 6. Mobile
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/pre-processual`);
  await page.getByRole("heading", { name: "Central pré-processual" }).waitFor();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/06-mobile-preprocessual.png`, fullPage: true });

  assert.deepEqual(errors, [], "sem erros de JavaScript");
  console.log("Interface Juris One: todas as verificações passaram. Capturas em", OUT);
  await browser.close();
})().catch(async (e) => {
  console.error(e);
  if (pagina) { console.error("URL na falha:", pagina.url()); await pagina.screenshot({ path: `${OUT}/falha.png`, fullPage: true }).catch(() => {}); }
  process.exit(1);
});
