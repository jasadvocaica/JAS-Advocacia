import { describe, expect, it } from "vitest";
import { categoriaDaNotificacao, notificacoesLidasAntigas } from "./categorias-notificacao";

describe("categoriaDaNotificacao", () => {
  it("separa prazos de processos e audiências", () => {
    expect(categoriaDaNotificacao("prazo_fatal")).toBe("prazos");
    expect(categoriaDaNotificacao("briefing_prazos_diario")).toBe("prazos");
    expect(categoriaDaNotificacao("audiencia")).toBe("prazos");
  });

  it("separa os lembretes de pauta do marketing dos prazos", () => {
    expect(
      categoriaDaNotificacao({ tipo: "prazo_24h", titulo: "Prazo interno vence em até 24h", descricao: "Marketing · aprovar pauta: Gestante" }),
    ).toBe("marketing");
    expect(categoriaDaNotificacao("marketing_atraso")).toBe("marketing");
  });

  it("deixa os prazos internos da Controladoria em grupo próprio", () => {
    expect(categoriaDaNotificacao({ tipo: "prazo_atrasado", descricao: "Protocolar petição — 21/12/2026 09:00" })).toBe("controladoria");
  });

  it("separa publicações, tarefas, avisos e relatórios", () => {
    expect(categoriaDaNotificacao("djen_nova_publicacao")).toBe("publicacoes");
    expect(categoriaDaNotificacao("datajud_novo_andamento")).toBe("publicacoes");
    expect(categoriaDaNotificacao("tarefa_atribuida")).toBe("tarefas");
    expect(categoriaDaNotificacao("mural_aviso")).toBe("avisos");
    expect(categoriaDaNotificacao("relatorio_mensal")).toBe("ia");
  });

  it("joga o resto em Outras", () => {
    expect(categoriaDaNotificacao("qualquer_coisa")).toBe("outras");
    expect(categoriaDaNotificacao(null)).toBe("outras");
  });
});

describe("notificacoesLidasAntigas", () => {
  const agora = new Date("2026-12-21T12:00:00Z");
  it("pega só as lidas com mais de 30 dias", () => {
    const itens = [
      { id: "a", lida: true, criado_em: "2026-11-01T00:00:00Z" },
      { id: "b", lida: false, criado_em: "2026-11-01T00:00:00Z" },
      { id: "c", lida: true, criado_em: "2026-12-10T00:00:00Z" },
    ];
    expect(notificacoesLidasAntigas(itens, 30, agora).map((n) => n.id)).toEqual(["a"]);
  });
});
