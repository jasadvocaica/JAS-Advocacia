import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MensagensPortal from "./MensagensPortal";
import { agruparConversas, type MensagemPortal } from "@/lib/mensagens-portal";

const m = vi.hoisted(() => ({ update: vi.fn(), insert: vi.fn(), erro: null as unknown }));
const msg = (id: string, cliente_id: string, remetente_tipo: string, criado_em: string, lida = false): MensagemPortal =>
  ({ id, cliente_id, processo_id: null, remetente_tipo, texto: `texto ${id}`, lida, criado_em, clientes: { nome: cliente_id === "c1" ? "Maria Sintética" : "João Sintético" } });
const LISTA = [
  msg("1", "c1", "cliente", "2026-12-28T10:00:00Z"), msg("2", "c2", "cliente", "2026-12-27T10:00:00Z"),
  msg("3", "c2", "escritorio", "2026-12-29T10:00:00Z"),
];
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  select: () => ({ order: () => ({ limit: async () => ({ data: LISTA, error: null }) }) }),
  update: (v: unknown) => ({ in: async (_c: string, ids: string[]) => { m.update(v, ids); return { error: null }; } }),
  insert: async (v: unknown) => { m.insert(v); return { error: m.erro }; },
}) } }));

describe("Mensagens do portal", () => {
  beforeEach(() => { vi.clearAllMocks(); m.erro = null; });
  it("quem espera resposta vem primeiro", () => {
    const c = agruparConversas(LISTA);
    expect(c.map((x) => [x.clienteId, x.esperando, x.naoLidas])).toEqual([["c1", true, 1], ["c2", false, 1]]);
  });
  it("abre, marca como lida e responde só para o cliente", async () => {
    render(<MemoryRouter><MensagensPortal /></MemoryRouter>);
    expect(await screen.findByText("1 cliente espera resposta.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Maria Sintética/ }));
    await waitFor(() => expect(m.update).toHaveBeenCalledWith(expect.objectContaining({ lida: true }), ["1"]));
    fireEvent.change(screen.getByLabelText("Resposta"), { target: { value: " Recebemos " } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(m.insert).toHaveBeenCalledWith({ cliente_id: "c1", remetente_tipo: "escritorio", remetente_id: "u1", texto: "Recebemos" }));
  });
  it("se falhar, o texto não se perde", async () => {
    m.erro = { message: "x" };
    render(<MemoryRouter><MensagensPortal /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: /Maria Sintética/ }));
    fireEvent.change(screen.getByLabelText("Resposta"), { target: { value: "Oi" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(m.insert).toHaveBeenCalled());
    expect(screen.getByLabelText("Resposta")).toHaveValue("Oi");
  });
});
