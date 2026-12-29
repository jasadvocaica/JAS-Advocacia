import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AudienciasPericias from "./AudienciasPericias";

const m = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), resposta: { data: [] as unknown[], error: null as unknown } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ hasPermission: () => true, user: { id: "u1" } }) }));
vi.mock("./ItemFormDialog", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: m.from } }));

const amanha = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(14, 0, 0, 0); return d.toISOString(); };
const ontem = () => { const d = new Date(); d.setDate(d.getDate() - 1); d.setHours(9, 0, 0, 0); return d.toISOString(); };

describe("Audiências e perícias", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.resposta = { data: [
      { id: "1", titulo: "Perícia da Maria", tipo: "pericia", status: "pendente", data_vencimento: amanha(), local: "INSS", o_que_levar: "Exames", cliente_confirmado: false, responsavel_id: "u1", cliente: { id: "c1", nome: "Maria Sintética", whatsapp: "65999990001" }, processo: null, responsavel: { id: "u1", nome: "Ana Teste" } },
      { id: "2", titulo: "Audiência do João", tipo: "audiencia", status: "pendente", data_vencimento: ontem(), local: null, link_virtual: "javascript:alert(1)", cliente_confirmado: false, responsavel_id: null, cliente: [{ id: "c2", nome: "João Sintético", whatsapp: null }], processo: null, responsavel: null },
    ], error: null };
    m.from.mockImplementation(() => ({
      select: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), not: vi.fn().mockReturnThis(),
      order: vi.fn().mockImplementation(async () => m.resposta),
      update: (v: unknown) => { m.update(v); return { eq: () => ({ select: async () => ({ data: [{ id: "1" }], error: null }) }) }; },
    }));
  });

  it("separa o que vem do que passou sem resultado, e não abre link estranho", async () => {
    render(<MemoryRouter><AudienciasPericias /></MemoryRouter>);
    expect(await screen.findByText("Perícia da Maria")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Amanhã" })).getByText("14:00")).toBeInTheDocument();
    const passou = screen.getByRole("region", { name: "Já passaram e estão sem resultado" });
    expect(within(passou).getByText("Registrar resultado")).toBeInTheDocument();
    expect(screen.queryByText("Abrir a sala")).not.toBeInTheDocument();
  });
  it("filtra por tipo e salva a confirmação do cliente", async () => {
    render(<MemoryRouter><AudienciasPericias /></MemoryRouter>);
    await screen.findByText("Audiência do João");
    fireEvent.click(screen.getByRole("button", { name: "Perícias" }));
    expect(screen.queryByText("Audiência do João")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox"));
    await waitFor(() => expect(m.update).toHaveBeenCalledWith({ cliente_confirmado: true }));
  });
  it("erro de carga não aparece como lista vazia", async () => {
    m.resposta = { data: null as never, error: { message: "x" } };
    render(<MemoryRouter><AudienciasPericias /></MemoryRouter>);
    expect(await screen.findByText(/Não consegui carregar a lista/)).toBeInTheDocument();
  });
});
