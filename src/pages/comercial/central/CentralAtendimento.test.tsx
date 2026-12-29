import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CentralAtendimento from "./CentralAtendimento";

const clicar = (nome: string | RegExp, onde: HTMLElement = document.body) => fireEvent.click(within(onde).getByRole("button", { name: nome }));
const escrever = (rotulo: string | RegExp, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
const conversa = (nome: string) => screen.getByRole("region", { name: `Conversa com ${nome}` });
const item = (nome: RegExp) => within(screen.getByRole("region", { name: "Lista de conversas" })).getByRole("button", { name: nome });
const simular = (nome: string) => { clicar("Teste, dados inventados"); clicar(nome); };
const verComo = (id: string) => { clicar("Teste, dados inventados"); escrever("Ver como", id); clicar("Fechar", screen.getByRole("region", { name: "Simular" })); };
const responderComo = (nome: string, texto: string) => {
  if (!screen.queryByLabelText(`Escrever como ${nome}`)) clicar(/^Teste: responder como/);
  escrever(`Escrever como ${nome}`, texto); clicar("Mandar texto");
};
const sugestao = () => screen.queryByRole("region", { name: "Sugestão do robô" });
const fecharGaveta = () => clicar("Fechar");

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2026, 11, 28, 15, 0)); localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("central de atendimento (teste)", () => {
  it("abre avisando que é teste e com quem está sem retorno no topo", () => {
    render(<CentralAtendimento />);
    expect(screen.getByRole("button", { name: /^Teste, dados inventados/ })).toBeTruthy();
    clicar("Conversas");
    const lista = within(screen.getByRole("region", { name: "Lista de conversas" })).getAllByRole("button").filter((x) => x.className === "ca-item");
    expect(lista.slice(0, 2).map((x) => x.textContent)).toEqual([expect.stringMatching(/Rita Moraes.*Sem retorno há 2h51.*ninguém assumiu/), expect.stringMatching(/Davi Prado.*Sem retorno há 35 min/)]);
    clicar(/^Sem retorno 2/);
    expect(screen.queryByRole("button", { name: /Lúcia Teles/ })).toBeNull();
  });

  it("responde e a conversa sai do vermelho", () => {
    render(<CentralAtendimento />);
    clicar(/Davi Prado/);
    escrever("Escreva uma mensagem", "Ouvi o seu áudio, obrigada.");
    clicar("Enviar mensagem");
    expect(within(conversa("Davi Prado")).getByText("Ouvi o seu áudio, obrigada.")).toBeTruthy();
    expect(item(/Davi Prado/).textContent).toContain("Esperando a pessoa");
  });

  it("robô: aprova o rascunho, a pessoa responde e vem a próxima pergunta", () => {
    render(<CentralAtendimento />);
    clicar(/Lúcia Teles/);
    clicar("Enviar sugestão");
    responderComo("Lúcia Teles", "Mato Grosso");
    fecharGaveta();
    expect(sugestao()!.textContent).toContain("Entendi. Qual é o modelo e o ano do carro?");
    clicar("Editar");
    expect((screen.getByLabelText("Editar a sugestão") as HTMLTextAreaElement).value).toContain("modelo e o ano");
    expect((screen.getByLabelText("O veículo está registrado em qual estado?") as HTMLInputElement).value).toBe("Mato Grosso");
    clicar(/^Teste: responder como/); clicar("Mandar áudio"); fecharGaveta();
    expect(sugestao()).toBeNull();
    expect(screen.getByText(/O robô parou aqui: a pessoa mandou áudio/)).toBeTruthy();
  });

  it("passa de setor, a outra pessoa vê e assume", () => {
    render(<CentralAtendimento />);
    clicar(/Lúcia Teles/);
    clicar("Passar");
    fireEvent.change(document.getElementById("ca-passar-setor")!, { target: { value: "analise" } });
    fireEvent.change(document.getElementById("ca-passar-pessoa")!, { target: { value: "caio" } });
    escrever("Recado", "Ver o laudo");
    clicar("Passar agora");
    verComo("caio");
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
    expect(within(ficha).getByText("Amanhã, 09:00").parentElement!.textContent).toContain("Pedir o laudo");
    escrever("Nova nota", "Liga cedo"); clicar("Guardar", ficha);
    expect(within(ficha).getByText("Liga cedo")).toBeTruthy();
    escrever("Valor da proposta", "1.200,50"); escrever("Forma de pagamento", "em 3 parcelas"); clicar("Registrar proposta", ficha);
    clicar("Aceitou", ficha); clicar("Virar cliente", ficha);
    expect(within(ficha).getByText(/1\.200,50, em 3 parcelas/)).toBeTruthy();
    expect(within(ficha).getByText("Ainda sem processo ligado.")).toBeTruthy();
    clicar("Funil");
    expect((screen.getByLabelText("Etapa de Lúcia Teles") as HTMLSelectElement).value).toBe("fechado");
  });

  it("chega lead novo e, passada 1 hora, ele fica sem retorno", () => {
    render(<CentralAtendimento />);
    simular("Chegou lead novo");
    expect(screen.getByRole("button", { name: /Bruna Sales.*Chegou agora/ })).toBeTruthy();
    simular("Passar 1 hora");
    expect(screen.getByRole("button", { name: /Bruna Sales.*Sem retorno há 1h/ })).toBeTruthy();
  });

  it("ajustes: muda setor, pergunta e resposta pronta, e vale na conversa", () => {
    render(<CentralAtendimento />);
    clicar("Ajustes");
    clicar("Mensagens");
    fireEvent.change(document.getElementById("ca-rt-r2")!, { target: { value: "Me manda o RG?" } });
    clicar("Equipe");
    fireEvent.change(document.getElementById("ca-s-comercial")!, { target: { value: "Recepção" } });
    fireEvent.click(screen.getByRole("button", { name: "Apagar Recepção" }));
    expect(screen.getByText(/conversas usam/)).toBeTruthy();
    clicar("Robô");
    escrever("Tese para editar", "ipva");
    clicar("Subir pergunta 4");
    escrever("Nova tese", "Isenção de IR");
    fireEvent.submit(screen.getByLabelText("Nova tese").closest("form")!);
    expect((screen.getByLabelText("Nome da tese") as HTMLInputElement).value).toBe("Isenção de IR");
    clicar("Conversas");
    clicar("Filtros");
    expect(screen.getByRole("option", { name: /^Recepção \(/ })).toBeTruthy();
    clicar(/Lúcia Teles/);
    clicar("Juntar"); clicar("Respostas prontas");
    clicar(/Pedir documentos/);
    expect((screen.getByLabelText("Escreva uma mensagem") as HTMLTextAreaElement).value).toBe("Me manda o RG?");
    clicar("Enviar sugestão");
    responderComo("Lúcia Teles", "Sim"); fecharGaveta();
    expect(sugestao()!.textContent).toContain("modelo e o ano");
  });

  it("encerra com motivo, guarda no navegador e recomeça", () => {
    const t = render(<CentralAtendimento />);
    clicar("Conversas"); clicar(/Paulo Nunes/);
    clicar("Mais opções"); clicar("Encerrar a conversa"); clicar("Desistiu");
    expect(screen.getByText(/Encerrada: Desistiu/)).toBeTruthy();
    t.unmount();
    render(<CentralAtendimento />);
    expect(screen.queryByRole("button", { name: /Paulo Nunes/ })).toBeNull();
    simular("Recomeçar o teste");
    clicar("Conversas");
    expect(item(/Paulo Nunes/)).toBeTruthy();
  });

  it("a equipe não mexe nos ajustes e a busca acha pela mensagem", () => {
    render(<CentralAtendimento />);
    clicar("Conversas");
    escrever("Buscar", "pericia");
    expect(screen.getByRole("button", { name: /Marcos Vidal/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Rita Moraes/ })).toBeNull();
    verComo("tania");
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

  it("hoje: começa por quem espera há mais tempo e abre a conversa", () => {
    render(<CentralAtendimento />);
    expect(screen.getByText(/6 pessoas esperam o escritório/)).toBeTruthy();
    clicar("Atender Rita Moraes");
    expect(conversa("Rita Moraes")).toBeTruthy();
  });

  it("programa os retornos da tese, a pessoa responde e eles param", () => {
    render(<CentralAtendimento />);
    clicar(/Lúcia Teles/); clicar("Enviar sugestão"); clicar("Juntar"); clicar("Programar mensagem"); clicar("Programar os 2");
    expect(within(conversa("Lúcia Teles")).getAllByText(/se a pessoa não responder antes/)).toHaveLength(2);
    responderComo("Lúcia Teles", "Mato Grosso");
    expect(screen.getByText(/2 mensagens programadas ficaram paradas/)).toBeTruthy();
    clicar("Apagar");
    expect(screen.queryByText(/ficaram paradas/)).toBeNull();
  });

  it("mensagem programada sai quando passa 1 dia", () => {
    render(<CentralAtendimento />);
    clicar("Conversas"); clicar(/Edson Paiva/);
    expect(within(conversa("Edson Paiva")).getAllByRole("button", { name: "Cancelar envio" })).toHaveLength(2);
    simular("Passar 1 dia");
    expect(within(conversa("Edson Paiva")).getAllByRole("button", { name: "Cancelar envio" })).toHaveLength(1);
    expect(within(conversa("Edson Paiva")).getByText(/, programada/)).toBeTruthy();
  });

  it("áudio com transcrição, foto guardada como documento, busca e pedido do que falta", () => {
    render(<CentralAtendimento />);
    clicar(/Davi Prado/);
    expect(within(conversa("Davi Prado")).getByText(/tenho o recibo/)).toBeTruthy();
    clicar(/^Teste: responder como/); clicar("Mandar foto"); fecharGaveta();
    escrever("Guardar Foto do documento.jpg como", "vei-d1");
    expect((screen.getByLabelText("Documento com foto") as HTMLInputElement).checked).toBe(true);
    clicar("Juntar"); clicar("Pedir documentos que faltam");
    expect((screen.getByLabelText("Escreva uma mensagem") as HTMLTextAreaElement).value).toContain("comprovante da venda, multas recebidas");
    clicar("Mais opções"); clicar("Procurar na conversa", screen.getByRole("region", { name: "Mais opções" }));
    escrever("Procurar nesta conversa", "recibo");
    expect(screen.getByText("1 mensagem encontrada")).toBeTruthy();
  });

  it("proposta recusada pede o motivo, e ele aparece nos resultados", () => {
    render(<CentralAtendimento />);
    clicar("Conversas"); clicar(/Paulo Nunes/); clicar("Não quis"); clicar("Fechou com outro escritório");
    clicar("Resultados"); clicar("Tudo");
    expect(screen.getByRole("rowheader", { name: "Fechou com outro escritório" })).toBeTruthy();
    verComo("caio");
    expect(screen.getByText("Só a gestora vê os resultados.")).toBeTruthy();
  });

  it("quem só acompanha vê a conversa, mas não tem onde escrever", () => {
    render(<CentralAtendimento />);
    clicar("Ajustes"); clicar("Equipe");
    fireEvent.click(document.getElementById("ca-pr-tania")!);
    verComo("tania");
    clicar("Hoje"); clicar(/Lúcia Teles/);
    expect(screen.queryByLabelText("Escreva uma mensagem")).toBeNull();
    expect(screen.getByText(/acompanha, mas não responde/)).toBeTruthy();
  });

  it("não chama rede nenhuma", () => {
    const f = vi.spyOn(globalThis, "fetch");
    render(<CentralAtendimento />);
    clicar(/Lúcia Teles/); clicar("Enviar sugestão"); clicar("Já fechou"); clicar("Virar cliente");
    expect(f).not.toHaveBeenCalled();
  });
});
