import { describe, expect, it } from "vitest";
import {
  alertasDoCaso, formVazio, hojeISO, mensagemErro, migracaoPendente, payloadCaso, percentual, validarCaso, situacaoInfo,
} from "./casos";

const agora = new Date(2026, 11, 6, 10, 0, 0); // 06/12/2026 local

describe("validarCaso", () => {
  it("exige responsável, próxima providência e acompanhamento em casos ativos", () => {
    const e = validarCaso(formVazio({ cliente_id: "c", titulo: "t", area: "a", tipo_acao: "x" }));
    expect(Object.keys(e).sort()).toEqual(["data_acompanhamento", "proxima_providencia", "responsavel_id"]);
  });

  it("aceita caso completo", () => {
    const e = validarCaso(formVazio({
      cliente_id: "c", titulo: "t", area: "a", tipo_acao: "x", responsavel_id: "r",
      proxima_providencia: "Ligar", data_acompanhamento: "2026-12-08",
    }));
    expect(e).toEqual({});
  });

  it("exige justificativa de suspensão, motivo de encerramento e origem da pendência", () => {
    const base = { cliente_id: "c", titulo: "t", area: "a", tipo_acao: "x" };
    expect(validarCaso(formVazio({ ...base, etapa: "suspenso", responsavel_id: "r", proxima_providencia: "p", data_acompanhamento: "2026-12-08" })))
      .toHaveProperty("justificativa_suspensao");
    const enc = validarCaso(formVazio({ ...base, etapa: "encerrado" }));
    expect(enc).toHaveProperty("motivo_encerramento");
    expect(enc).not.toHaveProperty("responsavel_id");
    expect(validarCaso(formVazio({ ...base, motivo_pendencia: "cliente_sem_retorno" }))).toHaveProperty("pendencia_origem");
  });

  it("não permite marcar protocolado pelo formulário (usa o fluxo de protocolo)", () => {
    expect(validarCaso(formVazio({ etapa: "protocolado" }))).toHaveProperty("etapa");
  });
});

describe("payloadCaso", () => {
  it("converte vazios em null e descarta origem sem motivo", () => {
    const p = payloadCaso(formVazio({ cliente_id: "c", titulo: " T ", area: "a", tipo_acao: "x", pendencia_origem: "cliente" }));
    expect(p.titulo).toBe("T");
    expect(p.responsavel_id).toBeNull();
    expect(p.pendencia_origem).toBeNull();
  });
});

describe("alertasDoCaso", () => {
  const base = { etapa: "analise_juridica" as const, prazo_interno: null, risco_juridico: false, atualizado_em: agora.toISOString() };
  it("detecta acompanhamento vencido e de hoje", () => {
    expect(alertasDoCaso({ ...base, data_acompanhamento: "2026-12-05" }, agora)).toEqual(["acompanhamento_vencido"]);
    expect(alertasDoCaso({ ...base, data_acompanhamento: "2026-12-06" }, agora)).toEqual(["acompanhamento_hoje"]);
  });
  it("detecta caso parado há mais de 7 dias e risco", () => {
    const velho = new Date(2026, 10, 20).toISOString();
    expect(alertasDoCaso({ ...base, data_acompanhamento: "2026-12-10", atualizado_em: velho, risco_juridico: true }, agora))
      .toEqual(["sem_atualizacao", "risco"]);
  });
  it("ignora casos protocolados ou encerrados", () => {
    expect(alertasDoCaso({ ...base, etapa: "protocolado", data_acompanhamento: "2026-01-01" }, agora)).toEqual([]);
  });
});

describe("utilitários", () => {
  it("hojeISO usa data local", () => expect(hojeISO(agora)).toBe("2026-12-06"));
  it("percentual com uma casa", () => {
    expect(percentual(1, 3)).toBe(33.3);
    expect(percentual(0, 0)).toBe(0);
  });
  it("situação padrão é não conferido", () => expect(situacaoInfo(null).v).toBe("nao_conferido"));
  it("traduz erros do banco", () => {
    expect(migracaoPendente({ code: "PGRST205", message: "Could not find the table" })).toBe(true);
    expect(mensagemErro({ code: "42501", message: "x" })).toMatch(/permissão/);
    expect(mensagemErro({ message: 'violates check constraint "casos_em_andamento_completos"' })).toMatch(/responsável/);
  });
});

describe("legivelHistorico", () => {
  it("traduz códigos de etapa", async () => {
    const { legivelHistorico } = await import("./casos");
    expect(legivelHistorico("Etapa: contrato_fechado → pronto_protocolo")).toBe("Etapa: Contrato fechado → Pronto para protocolo");
  });
});
