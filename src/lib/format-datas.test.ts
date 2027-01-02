import { describe, expect, it } from "vitest";
import { diasAte, formatDate, formatDateTime } from "./format";

describe("datas sem hora", () => {
  it("mostram o próprio dia, sem recuar pelo fuso", () => {
    expect(formatDate("2026-12-15")).toBe("15/12/2026");
    expect(formatDateTime("2026-12-15")).toBe("15/12/2026");
  });
  it("data com hora continua mostrando a hora", () => {
    expect(formatDateTime("2026-12-15T14:00:00-04:00")).toMatch(/15\/12\/2026.*\d{2}:\d{2}/);
  });
});

describe("dias até a data", () => {
  const agora = new Date(2027, 0, 1, 15, 40);
  it("conta dias de calendário, sem depender da hora", () => {
    expect(diasAte("2027-01-07", agora)).toBe(6);
    expect(diasAte(new Date(2027, 0, 7, 18, 0), agora)).toBe(6);
    expect(diasAte(new Date(2027, 0, 1, 18, 0), agora)).toBe(0);
    expect(diasAte(new Date(2027, 0, 1, 8, 0), agora)).toBe(0);
    expect(diasAte(new Date(2027, 0, 2, 8, 0), agora)).toBe(1);
    expect(diasAte("2026-12-31", agora)).toBe(-1);
  });
});
