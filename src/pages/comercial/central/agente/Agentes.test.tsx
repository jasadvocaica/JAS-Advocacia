import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configPadrao, type ConfigAgentes } from "@/lib/central/agente";
import CentralAtendimento from "../CentralAtendimento";
import type { LigacaoAgente } from "./ligacao";

const clicar = (nome: string | RegExp, onde: HTMLElement = document.body) => fireEvent.click(within(onde).getByRole("button", { name: nome }));
const escrever = (rotulo: string | RegExp, v: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: v } });
const mandar = (t: string) => { escrever("Escrever como a pessoa", t); clicar("Mandar"); };
const abrir = (p: Parameters<typeof CentralAtendimento>[0] = {}) => { render(<CentralAtendimento {...p} />); clicar("Agentes", screen.getByRole("navigation", { name: "Partes da central" })); };
const parte = (n: string) => clicar(n, screen.getByRole("navigation", { name: "Partes da agente" }));
const guardado = () => JSON.parse(localStorage.getItem("central-agentes-teste")!) as ConfigAgentes;
beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("agentes de atendimento", () => {
  it("vai da primeira mensagem ao contrato assinado, com os toques da gestora", () => {
    abrir();
    clicar("Conta de aplicativo bloqueada");
    mandar("Disseram que era conta duplicada"); mandar("Fiz, negaram"); mandar("3 anos");
    expect(screen.getByText("Você aceita este caso?")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Aceitar o caso" }) as HTMLButtonElement).disabled).toBe(true);
    escrever("Valor, em reais", "1.000"); escrever("Forma de pagamento", "em 2 vezes");
    clicar("Aceitar o caso");
    mandar("pode");
    expect(within(screen.getByLabelText("Conversa de teste")).getByText("Os honorários ficam em R$ 1.000,00, em 2 vezes.")).toBeTruthy();
    mandar("quero");
    clicar("A pessoa preencheu os dados no link");
    expect(screen.getByText(/Pediu o seu toque/)).toBeTruthy();
    clicar("Conferi, pode enviar"); clicar("A pessoa assinou"); clicar("Assinei");
    expect(screen.getByText(/Contrato fechado/)).toBeTruthy();
  });
  it("chama uma pessoa e pode voltar para a agente", () => {
    abrir(); clicar("Isenção de IPVA"); mandar("Tenho direito?");
    expect(screen.getByText("É com você agora")).toBeTruthy();
    clicar(/Devolver para/);
    expect(screen.queryByText("É com você agora")).toBeNull();
  });
  it("começa com o toque dela e guarda a mudança", () => {
    abrir(); parte("Agentes");
    expect((screen.getByRole("radio", { name: /Com o seu toque/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: /^Sozinha/ }));
    expect(guardado().agentes[0].contrato).toBe("sozinha");
  });
  it("cria setor e agente, que começa desligada", () => {
    abrir(); parte("Agentes");
    const menu = screen.getByRole("navigation", { name: "Setores" });
    escrever("Novo setor", "Família"); clicar("Criar", menu);
    escrever("Nome da agente", "Bia"); clicar("Criar agente");
    expect(within(menu).getByText("Bia, desligada")).toBeTruthy();
    expect(guardado().agentes).toHaveLength(2);
  });
  it("cria tese com pergunta, valor e sinal de alerta, e o teste já usa", () => {
    abrir(); parte("Teses e valores");
    escrever("Nova tese", "Voo atrasado"); clicar("Criar", screen.getByRole("navigation", { name: "Teses" }));
    escrever("Nova pergunta", "Qual foi o voo?");
    fireEvent.submit(screen.getByLabelText("Nova pergunta").closest("form")!);
    fireEvent.click(screen.getByRole("radio", { name: /Valor da tabela/ }));
    escrever("Valor, em reais", "500");
    parte("Testar"); clicar("Voo atrasado");
    expect(screen.getAllByText("Qual foi o voo?").length).toBeGreaterThan(0);
    mandar("O das 8h");
    expect((screen.getByLabelText("Valor, em reais") as HTMLInputElement).value).toBe("500");
  });
  it("sem servidor, mostra o que falta ligar e não oferece a IA", () => {
    abrir(); expect(screen.queryByText(/IA de verdade/)).toBeNull();
    parte("O que ligar"); expect(screen.getAllByText("Falta ligar")).toHaveLength(4);
  });
  it("copia e traz a configuração de volta com as perguntas; texto errado não muda nada", async () => {
    abrir(); parte("Agentes"); escrever("Nome", "Lia"); parte("O que ligar");
    clicar("Copiar a configuração");
    const t = (screen.getByLabelText("Configuração copiada") as HTMLTextAreaElement).value;
    parte("Agentes"); escrever("Nome", "Outra"); parte("O que ligar");
    escrever("Colar a configuração", "{}"); clicar("Usar esta");
    expect(guardado().agentes[0].nome).toBe("Outra");
    escrever("Colar a configuração", t); clicar("Usar esta");
    expect(guardado().agentes[0].nome).toBe("Lia");
  });
  it("com o servidor ligado, usa a IA só quando ela marca, e mostra o erro sem perder o texto", async () => {
    const entender = vi.fn().mockRejectedValueOnce(new Error("O limite do mês desta agente acabou.")).mockResolvedValue({ teseId: "ipva", respostas: {}, quer: null, chamar: null, entendeu: true, acolhida: "" });
    const ligacao: LigacaoAgente = { situacao: async () => ({ banco: true, openai: true, whatsapp: false, zapsign: false, gastoMes: 1.5 }), ler: async () => configPadrao("comercial"), guardar: vi.fn(async () => {}), entender };
    abrir({ ligacao });
    fireEvent.click(await screen.findByLabelText(/Usar a IA de verdade/));
    mandar("Oi, o carro é do meu filho");
    await screen.findByText("O limite do mês desta agente acabou.");
    expect((screen.getByLabelText("Escrever como a pessoa") as HTMLInputElement).value).toBe("Oi, o carro é do meu filho");
    clicar("Mandar");
    await waitFor(() => expect(screen.getAllByText("A isenção seria para você ou para alguém da família?").length).toBeGreaterThan(0));
    expect(entender).toHaveBeenCalledTimes(2);
    parte("O que ligar"); clicar("Guardar no sistema");
    await screen.findByText("Guardada no sistema.");
    expect(ligacao.guardar).toHaveBeenCalled();
  });
});
