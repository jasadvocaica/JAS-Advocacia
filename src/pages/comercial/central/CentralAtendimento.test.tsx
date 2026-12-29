import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CentralAtendimento from "./CentralAtendimento";

const clicar = (nome: string | RegExp, onde: HTMLElement = document.body) => fireEvent.click(within(onde).getByRole("button", { name: nome }));
const escrever = (rotulo: string | RegExp, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const conversa = (nome: string) => screen.getByRole("region", { name: `Conversa com ${nome}` });
const grupo = (titulo: RegExp) => screen.getByRole("heading", { name: titulo }).parentElement as HTMLElement;

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2026, 11, 28, 15, 0)); localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("central de atendimento (teste)", () => {
  it("abre avisando que é teste e com quem está sem retorno no topo", () => {
    render(<CentralAtendimento />);
    expect(screen.getByText(/Pessoas e casos inventados/)).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 })[0].textContent).toBe("Sem retorno do escritório 2");
    expect(within(grupo(/Sem retorno/)).getByText(/Ninguém assumiu ainda/)).toBeTruthy();
  });

  it("responde e a conversa sai do vermelho", () => {
    render(<CentralAtendimento />);
    clicar(/Davi Prado/);
    escrever("Escreva a resposta", "Ouvi o seu áudio, obrigada.");
    clicar("Enviar");
    expect(within(conversa("Davi Prado")).getByText("Ouvi o seu áudio, obrigada.")).toBeTruthy();
    expect(within(grupo(/Esperando a pessoa/)).getByRole("button", { name: /Davi Prado/ })).toBeTruthy();
  });

  it("robô: aprova o rascunho, a pessoa responde e vem a próxima pergunta", () => {
    render(<CentralAtendimento />);
    clicar(/Lúcia Teles/);
    clicar("Aprovar e enviar");
    escrever("Escrever como Lúcia Teles", "Mato Grosso");
    clicar("Mandar");
    expect((screen.getByLabelText(/Rascunho do robô/) as HTMLTextAreaElement).value).toBe("Entendi. Qual é o modelo e o ano do carro?");
    expect((screen.getByLabelText("O veículo está registrado em qual estado?") as HTMLInputElement).value).toBe("Mato Grosso");
    clicar("Mandar áudio");
    expect(screen.queryByLabelText(/Rascunho do robô/)).toBeNull();
    expect(screen.getByText(/O robô parou aqui: a pessoa mandou áudio/)).toBeTruthy();
  });

  it("passa de setor, a outra pessoa vê e assume", () => {
    render(<CentralAtendimento />);
    clicar(/Lúcia Teles/);
    clicar("Passar");
    fireEvent.change(document.getElementById("ca-passar-setor")!, { target: { value: "analise" } });
    fireEvent.change(document.getElementById("ca-passar-pessoa")!, { target: { value: "caio" } });
    escrever("Recado", "Ver o laudo");
    clicar("Passar a conversa");
    escrever("Ver como", "caio");
    expect(screen.queryByRole("button", { name: /Marta Reis/ })).toBeNull();
    clicar(/Lúcia Teles/);
    clicar("Assumir");
    expect(within(conversa("Lúcia Teles")).getByText("Caio (inventado) assumiu a conversa")).toBeTruthy();
  });

  it("ficha: etiqueta, etapa, próximo contato, nota e virar cliente", () => {
    render(<CentralAtendimento />);
    clicar(/Lúcia Teles/);
    const ficha = screen.getByRole("complementary", { name: "Ficha de Lúcia Teles" });
    clicar("URGENTE", ficha);
    expect(within(ficha).getByRole("button", { name: "URGENTE" }).getAttribute("aria-pressed")).toBe("true");
    escrever("Etapa do funil", "proposta");
    escrever("O que fazer no próximo contato", "Pedir o laudo");
    clicar("Amanhã, 9h", ficha);
    expect(within(ficha).getByText("29/12, 09:00").parentElement!.textContent).toContain("Pedir o laudo");
    escrever("Nova nota", "Liga cedo"); clicar("Guardar", ficha);
    expect(within(ficha).getByText("Liga cedo")).toBeTruthy();
    clicar("Virar cliente", ficha);
    expect(within(ficha).getByText("Ainda sem processo ligado.")).toBeTruthy();
    clicar("Funil");
    expect((screen.getByLabelText("Etapa de Lúcia Teles") as HTMLSelectElement).value).toBe("proposta");
  });

  it("chega lead novo e, passada 1 hora, ele fica sem retorno", () => {
    render(<CentralAtendimento />);
    clicar("Chegou lead novo");
    expect(within(grupo(/Para responder/)).getByText("Bruna Sales")).toBeTruthy();
    clicar("Passar 1 hora");
    expect(within(grupo(/Sem retorno/)).getByText("Bruna Sales")).toBeTruthy();
  });

  it("ajustes: muda setor, pergunta e resposta pronta, e vale na conversa", () => {
    render(<CentralAtendimento />);
    clicar("Ajustes");
    fireEvent.change(document.getElementById("ca-s-comercial")!, { target: { value: "Recepção" } });
    fireEvent.change(document.getElementById("ca-rt-r2")!, { target: { value: "Me manda o RG?" } });
    escrever("Tese para editar", "ipva");
    clicar("Subir pergunta 4");
    escrever("Nova tese", "Isenção de IR");
    fireEvent.submit(screen.getByLabelText("Nova tese").closest("form")!);
    expect((screen.getByLabelText("Nome da tese") as HTMLInputElement).value).toBe("Isenção de IR");
    fireEvent.click(screen.getByRole("button", { name: "Apagar Recepção" }));
    expect(screen.getByText(/conversas usam/)).toBeTruthy();
    clicar(/^Conversas/);
    expect(screen.getByRole("button", { name: /^Recepção/ })).toBeTruthy();
    clicar(/Lúcia Teles/);
    clicar("Respostas prontas");
    clicar(/Pedir documentos/);
    expect((screen.getByLabelText("Escreva a resposta") as HTMLTextAreaElement).value).toBe("Me manda o RG?");
    clicar("Aprovar e enviar");
    escrever("Escrever como Lúcia Teles", "Sim"); clicar("Mandar");
    expect((screen.getByLabelText(/Rascunho do robô/) as HTMLTextAreaElement).value).toContain("modelo e o ano");
  });

  it("encerra com motivo, guarda no navegador e recomeça", () => {
    const t = render(<CentralAtendimento />);
    clicar(/Paulo Nunes/);
    clicar("Encerrar"); clicar("Fechou contrato");
    expect(screen.getByText(/Encerrada: Fechou contrato/)).toBeTruthy();
    t.unmount();
    render(<CentralAtendimento />);
    expect(screen.queryByRole("button", { name: /Paulo Nunes/ })).toBeNull();
    clicar("Recomeçar o teste");
    expect(screen.getByRole("button", { name: /Paulo Nunes/ })).toBeTruthy();
  });

  it("a equipe não mexe nos ajustes e a busca acha pela mensagem", () => {
    render(<CentralAtendimento />);
    escrever("Buscar", "pericia");
    expect(screen.getByRole("button", { name: /Marcos Vidal/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Rita Moraes/ })).toBeNull();
    escrever("Ver como", "tania");
    clicar("Ajustes");
    expect(screen.getByText(/Só a gestora muda os ajustes/)).toBeTruthy();
  });

  it("no celular a conversa abre em tela cheia, fora do layout, e volta para a lista", () => {
    const antes = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    const { container } = render(<CentralAtendimento />);
    clicar(/Lúcia Teles/);
    expect(container.contains(conversa("Lúcia Teles"))).toBe(false);
    clicar("Ficha");
    expect(document.querySelector(".ca-cheia.tem-ficha")).not.toBeNull();
    clicar("Voltar para a conversa"); clicar("Voltar para a lista");
    expect(document.querySelector(".ca-cheia")).toBeNull();
    window.matchMedia = antes;
  });

  it("não chama rede nenhuma", () => {
    const f = vi.spyOn(globalThis, "fetch");
    render(<CentralAtendimento />);
    clicar(/Lúcia Teles/); clicar("Aprovar e enviar"); clicar("Virar cliente");
    expect(f).not.toHaveBeenCalled();
  });
});
