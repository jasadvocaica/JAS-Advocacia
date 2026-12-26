import { describe, expect, it } from "vitest";
import { variantesNumeroOab } from "../../supabase/functions/_shared/oab-variantes";

describe("variantesNumeroOab", () => {
  it("gera as grafias que o DJEN usa para o mesmo número", () => {
    expect(variantesNumeroOab("12345")).toEqual(["12345", "12345O", "12345/O", "12345/O-A"]);
  });
  it("parte só dos dígitos, mesmo se o cadastro tiver letras ou barra", () => {
    expect(variantesNumeroOab("12.345/O")).toEqual(["12345", "12345O", "12345/O", "12345/O-A"]);
  });
  it("não consulta nada sem número", () => {
    expect(variantesNumeroOab("")).toEqual([]);
  });
});
