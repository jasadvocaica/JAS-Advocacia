import { describe, expect, it } from "vitest";
import { faltasDoEvento, grupoDoEvento, horaDoEvento, juntarDataHora, textoLembrete, type EventoJuridico } from "./eventos-juridicos";

const evento = (extra: Partial<EventoJuridico> = {}): EventoJuridico => ({
  id: "e1", titulo: "Perícia", tipo: "pericia", status: "pendente", data_vencimento: new Date(2027, 1, 4, 14, 30).toISOString(),
  local: "INSS, sala 2", link_virtual: null, vara: null, o_que_levar: "RG e exames", cliente_confirmado: false, responsavel_id: "r1",
  cliente: { id: "c1", nome: "Maria Sintética", whatsapp: "65999990001" }, processo: null, responsavel: null, ...extra,
});

describe("eventos jurídicos", () => {
  it("junta dia e horário e reconhece quando falta o horário", () => {
    const d = juntarDataHora(new Date(2027, 1, 4), "14:30");
    expect(horaDoEvento(d.toISOString())).toBe("14:30");
    expect(horaDoEvento(juntarDataHora(d, "").toISOString())).toBeNull();
    expect(horaDoEvento(null)).toBeNull();
  });
  it("separa por proximidade", () => {
    const agora = new Date(2027, 1, 4, 18, 0);
    const g = (dia: number, h = 9) => grupoDoEvento(new Date(2027, 1, dia, h).toISOString(), agora);
    expect(g(3)).toBe("sem_resultado");
    expect(g(4)).toBe("hoje");
    expect(g(5)).toBe("amanha");
    expect(g(11)).toBe("semana");
    expect(g(20)).toBe("depois");
  });
  it("lista o que falta", () => {
    expect(faltasDoEvento(evento())).toEqual([]);
    expect(faltasDoEvento(evento({ local: null, o_que_levar: null, responsavel_id: null }))).toEqual(["local ou link", "o que levar", "quem acompanha"]);
  });
  it("monta o lembrete sem inventar o que não sabe", () => {
    const t = textoLembrete(evento());
    expect(t).toContain("Olá, Maria!");
    expect(t).toContain("04/02/2027, às 14:30");
    expect(t).toContain("Leve: RG e exames");
    expect(textoLembrete(evento({ local: null, o_que_levar: null }))).not.toMatch(/Local|Leve|null/);
  });
});
