import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PedidosInss from "./PedidosInss";

const m = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn(), falha: false }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ hasPermission: () => true, user: { id: "u1" } }) }));
vi.mock("@/pages/controladoria/ItemFormDialog", () => ({ default: () => null }));
vi.mock("@/pages/controladoria/equipe", () => { const equipe = [{ id: "u1", nome: "Ana Teste", email: null }]; return { useEquipeInterna: () => ({ equipe }) }; });
vi.mock("@/integrations/supabase/client", () => {
  const dados: Record<string, unknown[]> = {
    processos: [
      { id: "p1", nb_inss: "111", tipo_acao: "BPC", fase_administrativa: "Análise INSS", data_der: "2026-01-10", criado_em: "2026-01-10T00:00:00Z", cliente_id: "c1", responsavel_id: null, clientes: { nome: "Maria Sintética" } },
      { id: "p2", nb_inss: null, tipo_acao: null, fase_administrativa: "conferir", data_der: null, criado_em: new Date().toISOString(), cliente_id: "c2", responsavel_id: null, clientes: { nome: "João Sintético" } },
    ],
    andamentos: [],
    controladoria_itens: [{ id: "i1", titulo: "Juntar laudo", processo_id: "p1", data_vencimento: "2027-01-05T12:00:00Z", data_prazo_judicial: null }],
  };
  const from = (t: string) => {
    const r: any = {};
    ["select", "eq", "is", "in", "not", "order"].forEach((k) => { r[k] = () => r; });
    r.update = (v: unknown) => { m.update(t, v); return { eq: () => ({ select: async () => ({ data: [{ id: "p1" }], error: null }) }) }; };
    r.then = (ok: any) => Promise.resolve(m.falha && t === "processos" ? { data: null, error: { message: "x" } } : { data: dados[t], error: null }).then(ok);
    return r;
  };
  return { supabase: { from, rpc: m.rpc } };
});
const abrir = () => render(<MemoryRouter><PedidosInss /></MemoryRouter>);

describe("Pedidos no INSS", () => {
  beforeEach(() => { vi.clearAllMocks(); m.falha = false; m.rpc.mockResolvedValue({ data: "novo", error: null }); });

  it("separa por situação e não esconde fase que não reconhece", async () => {
    abrir();
    const analise = await screen.findByRole("region", { name: "Em análise" });
    expect(within(analise).getByText("Maria Sintética")).toBeInTheDocument();
    expect(within(analise).getByText(/Até 05\/01\/2027: Juntar laudo/)).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Sem situação anotada" })).getByText(/anotado: conferir/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Parados há 90 dias" }));
    expect(screen.queryByText("João Sintético")).not.toBeInTheDocument();
  });
  it("exigência cria prazo de 30 dias e muda a situação", async () => {
    abrir();
    fireEvent.click((await screen.findAllByRole("button", { name: "Exigência" }))[0]);
    fireEvent.change(screen.getByLabelText("Data da ciência"), { target: { value: "2026-12-15" } });
    expect(screen.getByText("14/01/2027")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Criar prazo" }));
    await waitFor(() => expect(m.rpc).toHaveBeenCalled());
    expect(m.rpc.mock.calls[0][1]._item).toMatchObject({ data_prazo_judicial: "2027-01-14", processo_id: expect.any(String), responsavel_id: "u1", prazo_conferido: false, origem: "perfil_processo" });
    await waitFor(() => expect(m.update).toHaveBeenCalledWith("processos", { fase_administrativa: "Com exigência" }));
  });
  it("erro ao criar o prazo não muda a situação do pedido", async () => {
    m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
    abrir();
    fireEvent.click((await screen.findAllByRole("button", { name: "Negado" }))[0]);
    fireEvent.click(screen.getByRole("button", { name: "Criar prazo" }));
    await waitFor(() => expect(m.rpc).toHaveBeenCalled());
    expect(m.update).not.toHaveBeenCalled();
  });
  it("erro de carga aparece como erro", async () => {
    m.falha = true;
    abrir();
    expect(await screen.findByText(/Não consegui carregar os pedidos/)).toBeInTheDocument();
  });
});
