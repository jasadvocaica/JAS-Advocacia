import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ItemFormDialog from "./ItemFormDialog";
import type { ControladoriaItem } from "./types";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
const TABELAS: Record<string, unknown[]> = {
  tipos_prazo: [{ id: "t15", nome: "Contestação", dias: 15, dias_uteis: true }],
  processos: [{ id: "p1", numero_cnj: "00012345520268110037", tipo_acao: null, cliente_id: "c1", comarca: null }],
  clientes: [{ id: "c1", nome: "Maria Sintética" }],
};
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1", email: "u@example.invalid" }, hasPermission: () => true }) }));
vi.mock("./equipe", async (orig) => ({ ...(await orig<typeof import("./equipe")>()), useEquipeInterna: () => ({ equipe: [{ id: "u1", nome: "Ana Teste", email: null }] }) }));
vi.mock("@/lib/email", () => ({ enviarEmailSilencioso: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => {
  const q = (t: string) => {
    const r: any = { then: (ok: any) => Promise.resolve({ data: TABELAS[t] ?? [], error: null }).then(ok) };
    ["select", "eq", "order", "in", "limit"].forEach((k) => { r[k] = () => r; });
    return r;
  };
  return { supabase: { from: q, rpc: m.rpc } };
});

const item = {
  id: "i1", titulo: "Contestação da Maria", tipo: "prazo_processual", status: "pendente", prioridade: "alta",
  cliente_id: "c1", processo_id: "p1", responsavel_id: "u1", tipo_prazo_id: "t15",
  data_intimacao: "2026-12-11", data_prazo_judicial: "2027-01-05", data_vencimento: new Date(2026, 11, 30).toISOString(),
  antecedencia_interna_dias: 2, prazo_conferido: true,
} as unknown as ControladoriaItem;

describe("prazo no formulário da Controladoria", () => {
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); m.rpc.mockResolvedValue({ data: "i1", error: null }); });

  it("abrir um prazo já lançado mostra a diferença, mas salva a data que estava", async () => {
    render(<ItemFormDialog open onOpenChange={() => {}} item={item} onSaved={() => {}} />);
    await waitFor(() => expect(screen.getByText("03/02/2027")).toBeInTheDocument());
    expect(screen.getByText(/está em 05\/01\/2027, diferente da sugestão/)).toBeInTheDocument();
    expect(screen.getByText(/Recesso de 20\/12 a 20\/01/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(m.rpc).toHaveBeenCalled());
    const enviado = m.rpc.mock.calls.find((c) => c[0] === "salvar_item_controladoria")![1]._item;
    expect(enviado.data_prazo_judicial).toBe("2027-01-05");
    expect(enviado.data_prazo_interno).toBe("2026-12-30");
    expect(enviado.prazo_conferido).toBe(true);
  });

  it("mudar a contagem recalcula e pede conferência de novo", async () => {
    render(<ItemFormDialog open onOpenChange={() => {}} item={item} onSaved={() => {}} />);
    await screen.findByText("03/02/2027");
    fireEvent.click(screen.getByRole("checkbox", { name: /corre no recesso/i }));
    await waitFor(() => expect(screen.queryByText(/diferente da sugestão/)).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(m.rpc).toHaveBeenCalled());
    const enviado = m.rpc.mock.calls.find((c) => c[0] === "salvar_item_controladoria")![1]._item;
    // 15 dias úteis a partir de 11/12/2026, sem parar no recesso: só Natal e Ano Novo ficam de fora
    expect(enviado.data_prazo_judicial).toBe("2027-01-05");
    expect(enviado.data_prazo_interno).toBe("2026-12-31");
    expect(enviado.prazo_conferido).toBe(false);
  });

  it("rascunho antigo não troca as datas de um prazo já lançado", async () => {
    const velho = JSON.stringify({ titulo: "Título velho", tipo: "prazo_processual", dataPrazoJudicial: "2027-03-01T04:00:00.000Z", dataVencimento: "2027-02-25T04:00:00.000Z" });
    localStorage.setItem("controladoria:rascunho:i1", velho);
    localStorage.setItem("controladoria:rascunho:v2:novo:", velho);
    render(<ItemFormDialog open onOpenChange={() => {}} item={item} onSaved={() => {}} />);
    await screen.findByText("03/02/2027");
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(m.rpc).toHaveBeenCalled());
    const enviado = m.rpc.mock.calls.find((c) => c[0] === "salvar_item_controladoria")![1]._item;
    expect(enviado.titulo).toBe("Contestação da Maria");
    expect(enviado.data_prazo_judicial).toBe("2027-01-05");
  });

  it("rascunho de uma intimação não entra na tarefa de outra", async () => {
    localStorage.setItem("controladoria:rascunho:v2:novo:pje_publicacao|p1|Intimação A", JSON.stringify({ titulo: "Intimação A", processoId: "p1" }));
    render(<ItemFormDialog open onOpenChange={() => {}} item={null} onSaved={() => {}} prefill={{ origem: "pje_publicacao", processoId: "p2", titulo: "Intimação B" }} />);
    expect(await screen.findByDisplayValue("Intimação B")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Intimação A")).not.toBeInTheDocument();
  });
});
