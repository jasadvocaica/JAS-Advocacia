import { describe, expect, it } from "vitest";
import { agruparNomesParecidos, distanciaEdicao, nomesParecidos } from "./nomes-parecidos";

describe("nomesParecidos", () => {
  it("acha nome com uma letra a mais e sobrenome a mais", () => {
    expect(nomesParecidos("Liciane Davila", "LICIANE DAVILLA RODRIGUES")).toBe(true);
  });

  it("acha só o primeiro nome cadastrado sozinho", () => {
    expect(nomesParecidos("KELLY", "KELLY AUGUSTA NOGUEIRA DE MENDONCA FERREIRA")).toBe(true);
  });

  it("acha troca de uma letra e acento", () => {
    expect(nomesParecidos("DIEGO FAGUNDES SILVA BONFIM", "Diego Fagundes Silva Bomfim Júnior")).toBe(true);
  });

  it("não junta pessoas com primeiro nome diferente", () => {
    expect(nomesParecidos("Ana Paula Souza", "Maria Paula Souza")).toBe(false);
  });

  it("não junta sobrenomes diferentes", () => {
    expect(nomesParecidos("Douglas Mari", "Douglas Santos da Costa")).toBe(false);
  });

  it("não conta nomes exatamente iguais (já são homônimos exatos)", () => {
    expect(nomesParecidos("Bruna Gomes", "BRUNA GOMES")).toBe(false);
  });

  it("não junta primeiros nomes que só diferem por uma letra", () => {
    expect(nomesParecidos("ANDERSON", "Wanderson Carlos de Andrade")).toBe(false);
  });

  it("não confunde palavras curtas", () => {
    expect(nomesParecidos("Ana Lia", "Ana Lis")).toBe(false);
  });
});

describe("distanciaEdicao", () => {
  it("conta uma letra a mais", () => {
    expect(distanciaEdicao("davila", "davilla")).toBe(1);
  });
});

describe("agruparNomesParecidos", () => {
  it("agrupa nomes parecidos e deixa de fora quem tem CPF diferente", () => {
    const grupos = agruparNomesParecidos([
      { id: "1", nome: "Liciane Davila", cpf_cnpj: null },
      { id: "2", nome: "LICIANE DAVILLA RODRIGUES", cpf_cnpj: "022.519.841-00" },
      { id: "3", nome: "Kelly", cpf_cnpj: "111.444.777-35" },
      { id: "4", nome: "Kelly Augusta Ferreira", cpf_cnpj: "529.982.247-25" },
      { id: "5", nome: "Carmen Stocco", cpf_cnpj: null },
    ]);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].map((c) => c.id).sort()).toEqual(["1", "2"]);
  });
});
