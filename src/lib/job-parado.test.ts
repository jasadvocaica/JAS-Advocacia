import { describe, expect, it } from "vitest";
import { jobParado } from "./job-parado";

const agora = new Date("2026-12-21T20:00:00Z");

describe("jobParado", () => {
  it("marca como parada a importação que está processando há mais de 6 horas", () => {
    expect(jobParado({ status: "processando", iniciado_em: "2026-08-29T18:30:00Z" }, agora)).toBe(true);
    expect(jobParado({ status: "aguardando", iniciado_em: "2026-12-21T10:00:00Z" }, agora)).toBe(true);
  });
  it("não marca as recentes nem as já terminadas", () => {
    expect(jobParado({ status: "processando", iniciado_em: "2026-12-21T19:00:00Z" }, agora)).toBe(false);
    expect(jobParado({ status: "concluido", iniciado_em: "2026-08-29T18:30:00Z" }, agora)).toBe(false);
    expect(jobParado({ status: "processando", iniciado_em: null }, agora)).toBe(false);
  });
});
