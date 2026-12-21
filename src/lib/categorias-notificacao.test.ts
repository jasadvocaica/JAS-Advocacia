import { describe, expect, it } from "vitest";
import { categoriaDaNotificacao } from "./categorias-notificacao";

describe("categoriaDaNotificacao", () => {
  it("separa prazos e audiências", () => {
    expect(categoriaDaNotificacao("prazo_fatal")).toBe("prazos");
    expect(categoriaDaNotificacao("briefing_prazos_diario")).toBe("prazos");
    expect(categoriaDaNotificacao("audiencia")).toBe("prazos");
  });

  it("separa publicações e andamentos", () => {
    expect(categoriaDaNotificacao("djen_nova_publicacao")).toBe("publicacoes");
    expect(categoriaDaNotificacao("datajud_novo_andamento")).toBe("publicacoes");
  });

  it("separa tarefas, avisos e relatórios", () => {
    expect(categoriaDaNotificacao("tarefa_atribuida")).toBe("tarefas");
    expect(categoriaDaNotificacao("mural_aviso")).toBe("avisos");
    expect(categoriaDaNotificacao("relatorio_mensal")).toBe("ia");
    expect(categoriaDaNotificacao("peticao_gerada")).toBe("ia");
  });

  it("joga o resto em Outras", () => {
    expect(categoriaDaNotificacao("qualquer_coisa")).toBe("outras");
    expect(categoriaDaNotificacao(null)).toBe("outras");
  });
});
