import { describe, expect, it } from "vitest";
import { CALENDARIOS_2027 } from "./calendarios-2027";
import { FERIADOS_CAPITAIS_2027 } from "./feriados-capitais";
import { calcularPrazo, feriadosNacionais, noRecesso } from "./prazos-forenses";
import { comarcaDoProcesso, foroDoProcesso, nomeDoForo, TRIBUNAIS } from "./tribunais";

const cnj = (jtr: string, origem = "0001") => `0001234-55.2026.${jtr[0]}.${jtr.slice(1)}.${origem}`;

describe("tribunais do país", () => {
  it("tem os 27 estaduais, os 6 federais, os 24 do trabalho e os 5 superiores", () => {
    const conta = (ramo: string) => TRIBUNAIS.filter((t) => t.ramo === ramo).length;
    expect([conta("estadual"), conta("federal"), conta("trabalho"), conta("superior")]).toEqual([27, 6, 24, 5]);
    expect(new Set(TRIBUNAIS.map((t) => t.id)).size).toBe(TRIBUNAIS.length);
  });
  it("lê o tribunal pelo número em todo o país", () => {
    const casos: [string, string][] = [
      ["801", "tjac"], ["805", "tjba"], ["807", "tjdft"], ["809", "tjgo"], ["811", "tjmt"], ["812", "tjms"], ["813", "tjmg"],
      ["814", "tjpa"], ["816", "tjpr"], ["817", "tjpe"], ["819", "tjrj"], ["821", "tjrs"], ["822", "tjro"], ["823", "tjrr"],
      ["824", "tjsc"], ["825", "tjse"], ["826", "tjsp"], ["827", "tjto"], ["401", "trf1"], ["406", "trf6"], ["501", "trt1"],
      ["524", "trt24"], ["500", "tst"], ["100", "stf"], ["300", "stj"], ["600", "tse"], ["611", "eleitoral"], ["913", "militar"],
      ["828", "outro"], ["407", "outro"], ["590", "outro"], ["200", "outro"],
    ];
    for (const [jtr, id] of casos) expect([jtr, foroDoProcesso(cnj(jtr))]).toEqual([jtr, id]);
  });
  it("lê a cidade onde há tabela do tribunal, e não inventa nos outros", () => {
    expect(comarcaDoProcesso(cnj("826", "0100"))).toBe("São Paulo");
    expect(comarcaDoProcesso(cnj("404", "7000"))).toBe("Curitiba");
    expect(comarcaDoProcesso(cnj("811", "0041"))).toBeNull();
    expect(comarcaDoProcesso("123")).toBeNull();
  });
  it("dá nome a todos", () => {
    expect(nomeDoForo("tjmt")).toBe("Justiça Estadual de Mato Grosso (TJMT)");
    expect(nomeDoForo("trt23")).toBe("Justiça do Trabalho (TRT23, MT)");
    expect(nomeDoForo("xyz")).toBe("Outro tribunal");
  });
});

describe("calendário de 2027", () => {
  const cals = Object.entries(CALENDARIOS_2027);
  it("cobre todos os tribunais, menos TRE e Justiça Militar", () => {
    const esperados = TRIBUNAIS.filter((t) => t.ramo !== "outros").map((t) => t.id).sort();
    expect(cals.map(([id]) => id).sort()).toEqual(esperados);
  });
  it("só tem dia de semana fora do recesso, e nenhum dia é certo e duvidoso ao mesmo tempo", () => {
    for (const [id, c] of cals) {
      const dias = [c.parados, c.meioExpediente ?? {}, c.aConferir].flatMap((x) => Object.keys(x));
      for (const d of dias) {
        const iso = `2027-${d}`;
        const semana = new Date(`${iso}T12:00:00Z`).getUTCDay();
        expect([id, d, semana > 0 && semana < 6, noRecesso(iso)]).toEqual([id, d, true, false]);
      }
      expect([id, new Set(dias).size]).toEqual([id, dias.length]);
    }
  });
  it("calendário conferido tem fonte, e o que não foi conferido nunca traz Cinzas, emenda ou Corpus Christi como certos", () => {
    for (const [id, c] of cals) {
      if (c.situacao === "ato") expect([id, /^https:\/\//.test(c.fonte ?? "")]).toEqual([id, true]);
      else for (const d of ["02-10", "05-27", "05-28", "09-06", "10-28", "10-29"]) expect([id, d in c.parados]).toEqual([id, false]);
      if (c.situacao !== "ato") expect([id, c.meioExpediente]).toEqual([id, undefined]);
    }
  });
  it("feriado de capital cai em dia de semana e não repete o nacional", () => {
    const nacionais = new Set(feriadosNacionais(2027).map((f) => f.data));
    for (const f of FERIADOS_CAPITAIS_2027) {
      const iso = `2027-${f.dia}`;
      expect([0, 6]).not.toContain(new Date(`${iso}T12:00:00Z`).getUTCDay());
      expect(nacionais.has(iso)).toBe(false);
    }
  });
  it("nenhum tribunal dá prazo menor que o de feriados nacionais, nem passa do limite com as dúvidas", () => {
    for (const t of TRIBUNAIS) {
      for (const data of ["2027-02-03", "2027-03-15", "2027-05-20", "2027-09-01", "2027-10-05", "2027-10-25", "2027-12-01"]) {
        const r = calcularPrazo({ data, dias: 15, diasUteis: true, foro: t.id });
        const base = calcularPrazo({ data, dias: 15, diasUteis: true, foro: "outro" });
        expect(r.dataFinal >= base.dataFinal).toBe(true);
        if (r.dataSeConfirmar) expect(r.dataSeConfirmar >= r.dataFinal).toBe(true);
      }
    }
  });
});
