import { describe, expect, it } from "vitest";
import { termoSeguro } from "./busca";

describe("termoSeguro", () => {
  it("remove caracteres que quebram o filtro or() do PostgREST", () => {
    expect(termoSeguro("Silva, Maria")).toBe("Silva Maria");
    expect(termoSeguro("ação (revisional)*")).toBe("ação revisional");
    expect(termoSeguro("100%")).toBe("100");
  });
  it("preserva pontuação de CPF e número CNJ", () => {
    expect(termoSeguro(" 123.456.789-00 ")).toBe("123.456.789-00");
    expect(termoSeguro("5000123-45.2026.4.01.3600")).toBe("5000123-45.2026.4.01.3600");
  });
});
