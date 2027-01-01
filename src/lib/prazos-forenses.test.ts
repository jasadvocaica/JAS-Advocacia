import { describe, expect, it } from "vitest";
import {
  calcularPrazo, diasParadosDoForo, foroDoProcesso, pascoa, prazosParaRevisar, voltarDiasUteis, type EntradaPrazo,
} from "./prazos-forenses";

const calc = (e: Partial<EntradaPrazo> & { data: string; dias: number }) =>
  calcularPrazo({ diasUteis: true, foro: "tjmt", ...e });

describe("calendário", () => {
  it("acerta a Páscoa e as datas móveis", () => {
    expect(pascoa(2026)).toBe("2026-04-05");
    expect(pascoa(2027)).toBe("2027-03-28");
    expect(pascoa(2028)).toBe("2028-04-16");
    const trf = diasParadosDoForo("trf1", 2027).map((d) => d.data);
    expect(trf).toEqual(expect.arrayContaining(["2027-02-08", "2027-02-09", "2027-03-24", "2027-03-25", "2027-03-26", "2027-11-01", "2027-12-08"]));
  });
  it("lê o tribunal pelo número do processo", () => {
    expect(foroDoProcesso("0001234-55.2026.8.11.0037")).toBe("tjmt");
    expect(foroDoProcesso("0001234-55.2026.4.01.3600")).toBe("trf1");
    expect(foroDoProcesso("0001234-55.2026.5.23.0076")).toBe("trt23");
    expect(foroDoProcesso("0001234-55.2026.2.00.0000")).toBe("outro");
    expect(foroDoProcesso("123")).toBeNull();
    expect(foroDoProcesso(null)).toBeNull();
  });
});

describe("prazo processual em dias úteis", () => {
  it("conta 15 dias simples, sem o dia da intimação", () => {
    expect(calc({ data: "2026-06-08", dias: 15 }).dataFinal).toBe("2026-06-29");
  });
  it("para no recesso e volta em 21/01", () => {
    // 11/12/2026 é sexta. Contam 14 a 18/12 (5) e depois 21/01 em diante.
    const r = calc({ data: "2026-12-11", dias: 15 });
    expect(r.passouPeloRecesso).toBe(true);
    expect(r.primeiroDia).toBe("2026-12-14");
    expect(r.dataFinal).toBe("2027-02-03");
  });
  it("na Justiça do Trabalho também para em 21 e 22/01/2027", () => {
    const r = calc({ data: "2026-12-11", dias: 6, foro: "trt23" });
    expect(r.dataFinal).toBe("2027-01-25");
    expect(r.pulados.map((p) => p.data)).toEqual(["2027-01-21", "2027-01-22"]);
    expect(calc({ data: "2026-12-11", dias: 6, foro: "trf1" }).dataFinal).toBe("2027-01-21");
  });
  it("intimação dentro do recesso começa a contar em 21/01", () => {
    const r = calc({ data: "2027-01-12", dias: 5 });
    expect(r.primeiroDia).toBe("2027-01-21");
    expect(r.dataFinal).toBe("2027-01-27");
  });
  it("disponibilizado no Diário: publica no dia útil seguinte e conta do próximo", () => {
    // disponibilizado na sexta 06/11/2026, publicado na segunda 09/11, conta de terça 10/11
    const r = calc({ data: "2026-11-06", dias: 5, marco: "disponibilizacao" });
    expect(r.primeiroDia).toBe("2026-11-10");
    expect(r.dataFinal).toBe("2026-11-16");
  });
  it("disponibilizado na véspera do recesso só começa em 21/01", () => {
    const r = calc({ data: "2026-12-18", dias: 1, marco: "disponibilizacao" });
    expect(r.dataFinal).toBe("2027-01-21");
  });
  it("feriado do tribunal só vale naquele tribunal", () => {
    expect(calc({ data: "2027-03-22", dias: 2, foro: "trf1" }).dataFinal).toBe("2027-03-29");
    expect(calc({ data: "2027-03-22", dias: 2, foro: "tjmt" }).dataFinal).toBe("2027-03-24");
    expect(calc({ data: "2027-03-22", dias: 2, foro: "outro" }).dataFinal).toBe("2027-03-24");
  });
  it("Quarta-feira de Cinzas conta no meio, mas não encerra nem começa prazo", () => {
    const sp = { foro: "tjsp" };
    expect(calc({ ...sp, data: "2027-02-05", dias: 1 }).dataFinal).toBe("2027-02-11");
    expect(calc({ ...sp, data: "2027-02-04", dias: 2 }).dataFinal).toBe("2027-02-11");
    expect(calc({ ...sp, data: "2027-02-04", dias: 3 }).dataFinal).toBe("2027-02-11");
  });
  it("data vista só em notícia não estende: mostra a dúvida e até onde o prazo iria", () => {
    const r = calc({ data: "2027-02-04", dias: 2 });
    expect(r.dataFinal).toBe("2027-02-08");
    expect(r.aConferir.map((d) => d.data)).toEqual(["2027-02-08"]);
    expect(r.dataSeConfirmar).toBe("2027-02-11");
  });
  it("o dia que a gestora conferiu passa a valer só naquele tribunal", () => {
    const feriados = [{ data: "2027-02-08", descricao: "Carnaval (TJMT)", tipo: "estadual", uf: "TJMT" }];
    const e = { data: "2027-02-04", dias: 2, feriados };
    expect(calc(e).dataFinal).toBe("2027-02-10");
    expect(calc({ ...e, foro: "tjms" }).dataFinal).toBe("2027-02-08");
    expect(calc({ ...e, foro: "trt23" }).dataFinal).toBe("2027-02-08");
  });
  it("feriado do estado vale no tribunal daquele estado, e não no que atende vários", () => {
    const feriados = [{ data: "2027-06-08", descricao: "Feriado (GO)", tipo: "estadual", uf: "GO" }];
    const e = { data: "2027-06-07", dias: 1, feriados };
    expect(calc({ ...e, foro: "tjgo" }).dataFinal).toBe("2027-06-09");
    expect(calc({ ...e, foro: "trt18" }).dataFinal).toBe("2027-06-09");
    expect(calc({ ...e, foro: "trf1" }).dataFinal).toBe("2027-06-08");
  });
  it("feriado da capital só avisa, e só para o tribunal daquele estado", () => {
    const e = { data: "2027-04-07", dias: 1, comarca: "Cuiabá" };
    expect(calc(e).dataFinal).toBe("2027-04-08");
    expect(calc(e).avisos.join(" ")).toContain("em Cuiabá");
    expect(calc({ ...e, foro: "tjsp" }).aConferir).toEqual([]);
  });
  it("feriado transferido: no TJPE Corpus Christi é na sexta, e no TRT12 o 11/08 tem expediente", () => {
    expect(calc({ foro: "tjpe", data: "2027-05-26", dias: 1 }).dataFinal).toBe("2027-05-27");
    expect(calc({ foro: "tjpe", data: "2027-05-27", dias: 1 }).dataFinal).toBe("2027-05-31");
    expect(calc({ foro: "trt12", data: "2027-08-10", dias: 1 }).dataFinal).toBe("2027-08-11");
  });
  it("calendário achado mas não comparado com o texto não estende o prazo: avisa até onde pode ir", () => {
    const r = calc({ foro: "tjpa", data: "2027-05-26", dias: 1 });
    expect(r.dataFinal).toBe("2027-05-27");
    expect(r.dataSeConfirmar).toBe("2027-05-31");
    expect(calc({ foro: "stj", data: "2027-02-05", dias: 1 }).dataFinal).toBe("2027-02-10");
    expect(calc({ foro: "tjse", data: "2027-02-05", dias: 1 }).dataFinal).toBe("2027-02-08");
  });
  it("tribunal sem calendário avisa e usa só a lei", () => {
    const r = calc({ foro: "tjrj", data: "2027-04-22", dias: 1 });
    expect(r.dataFinal).toBe("2027-04-26"); // 23/04, São Jorge, é feriado por lei estadual
    expect(r.avisos.join(" ")).toContain("Não achei o calendário de 2027");
  });
  it("STJ avisa das férias dos ministros sem somar os dias", () => {
    const r = calc({ foro: "stj", data: "2026-12-11", dias: 6 });
    expect(r.dataFinal).toBe("2027-01-21");
    expect(r.avisos.join(" ")).toContain("férias dos ministros");
  });
  it("dia não confirmado não estende o prazo e vira aviso", () => {
    const r = calc({ data: "2027-10-27", dias: 2 });
    expect(r.dataFinal).toBe("2027-10-29");
    expect(r.avisos.join(" ")).toContain("28/10/2027");
  });
  it("marcado para correr no recesso, não suspende", () => {
    expect(calc({ data: "2026-12-18", dias: 5, correNoRecesso: true }).dataFinal).toBe("2026-12-28");
  });
  it("feriado municipal só entra na comarca certa, e recesso do escritório nunca", () => {
    const feriados = [
      { data: "2027-05-13", descricao: "Aniversário da cidade", tipo: "municipal", uf: "MT", cidade: "Primavera do Leste" },
      { data: "2027-05-14", descricao: "Folga da equipe", tipo: "escritorio" },
    ];
    const base = { data: "2027-05-12", dias: 1, feriados };
    expect(calc(base).dataFinal).toBe("2027-05-13");
    expect(calc({ ...base, comarca: "Comarca de Primavera do Leste" }).dataFinal).toBe("2027-05-14");
    expect(calc({ ...base, comarca: "Cuiabá" }).dataFinal).toBe("2027-05-13");
  });
  it("avisa quando o ano não tem calendário do tribunal", () => {
    expect(calc({ data: "2028-02-01", dias: 5 }).avisos.join(" ")).toContain("2028");
  });
});

describe("prazo em dias corridos", () => {
  it("INSS conta 30 dias seguidos, inclusive no recesso", () => {
    const r = calc({ data: "2026-12-15", dias: 30, diasUteis: false, foro: "inss" });
    expect(r.dataFinal).toBe("2027-01-14");
    expect(r.passouPeloRecesso).toBe(false);
  });
  it("INSS: último dia sem expediente vai para o próximo dia útil", () => {
    // 30 dias depois de 02/12/2026 é 01/01/2027, sexta e feriado
    expect(calc({ data: "2026-12-02", dias: 30, diasUteis: false, foro: "inss" }).dataFinal).toBe("2027-01-04");
  });
  it("INSS nunca conta em dias úteis, mesmo com o tipo de prazo errado", () => {
    expect(calc({ data: "2026-12-15", dias: 30, diasUteis: true, foro: "inss" }).dataFinal).toBe("2027-01-14");
  });
  it("prazo da lei em dias seguidos fica na data mais cedo e avisa", () => {
    const r = calc({ data: "2026-10-02", dias: 120, diasUteis: false });
    expect(r.dataFinal).toBe("2027-01-30");
    expect(r.avisos.join(" ")).toContain("01/02/2027");
  });
  it("recusa entrada inválida", () => {
    expect(() => calc({ data: "", dias: 5 })).toThrow();
    expect(() => calc({ data: "2026-10-02", dias: 0 })).toThrow();
  });
});

describe("meta interna e revisão", () => {
  it("volta dias úteis e pula feriado", () => {
    expect(voltarDiasUteis("2027-04-22", 2)).toBe("2027-04-19");
    expect(voltarDiasUteis("2027-04-22", 0)).toBe("2027-04-22");
  });
  it("mostra só os prazos com data diferente, com os de risco primeiro", () => {
    const item = (id: string, data_prazo_judicial: string, extra = {}) => ({
      id, titulo: id, tipo: "prazo_processual", status: "pendente", data_intimacao: "2026-12-11",
      data_prazo_judicial, numero_cnj: "0001234-55.2026.8.11.0037", tipoPrazo: { dias: 15, dias_uteis: true }, ...extra,
    });
    const r = prazosParaRevisar([
      item("cedo", "2027-01-05"), item("certo", "2027-02-03"), item("tarde", "2027-02-10"),
      item("feito", "2027-01-05", { status: "concluido" }), item("sem-regra", "2027-01-05", { tipoPrazo: null }),
    ], "2026-12-29");
    expect(r.map((x) => [x.item.id, x.risco])).toEqual([["tarde", true], ["cedo", false]]);
    expect(r[0].dependeDe).toEqual([]);
  });
  it("avisa quando a data lançada só vale se o tribunal parar em dia não confirmado", () => {
    const [r] = prazosParaRevisar([{
      id: "x", titulo: "x", tipo: "prazo_processual", status: "pendente", data_intimacao: "2027-02-04",
      data_prazo_judicial: "2027-02-11", numero_cnj: "0001234-55.2026.8.11.0037", tipoPrazo: { dias: 2, dias_uteis: true },
    }], "2027-02-01");
    expect(r.recalculada).toBe("2027-02-08");
    expect(r.risco).toBe(true);
    expect(r.dependeDe.map((d) => d.data)).toEqual(["2027-02-08"]);
  });
});
