import { fireEvent, render, renderHook, screen, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppLayout from "./AppLayout";
import { ESCONDIDOS_DE_INICIO, useMenuEscondido } from "@/hooks/useMenuEscondido";

const auth = vi.hoisted(() => ({ gestor: true, papeis: [] as string[], comercial: false }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isGestor: auth.gestor, roles: auth.papeis, user: { id: "u1" }, profile: { nome: "Teste", email: "t@example.invalid" }, hasPermission: () => true, refresh: vi.fn(), signOut: vi.fn() }) }));
vi.mock("@/pages/comercial/contratacoes/useComercial", () => ({ useComercial: () => ({ data: null }) }));
vi.mock("@/hooks/useAcessoAtendimentoComercial", () => ({ useAcessoAtendimentoComercial: () => auth.gestor || auth.comercial }));
vi.mock("@/hooks/useMuralAvisos", () => ({ useMuralAvisos: () => ({ naoLidos: 0 }) }));
vi.mock("@/hooks/useMensagensPortalNaoLidas", () => ({ useMensagensPortalNaoLidas: () => 3 }));
vi.mock("@/components/layout/NotificacoesBadge", () => ({ NotificacoesBadge: () => null }));
vi.mock("@/components/layout/GlobalSearch", () => ({ GlobalSearch: () => null }));
vi.mock("@/components/PreviewBanner", () => ({ PreviewBanner: () => null }));
vi.mock("@/components/VisualizarComoDialog", () => ({ VisualizarComoDialog: () => null }));
vi.mock("@/components/assistente/AssistenteFlutuante", () => ({ AssistenteFlutuante: () => null }));

const abrir = (rota: string) => render(<MemoryRouter initialEntries={[rota]}><AppLayout /></MemoryRouter>);

describe("menu do sistema", () => {
  beforeEach(() => { localStorage.clear(); auth.gestor = true; auth.papeis = []; auth.comercial = false; });
  it("Diligências e Atendimento comercial só aparecem para quem o banco deixa entrar", () => {
    auth.gestor = false; auth.papeis = ["administrativo"];
    const a = abrir("/controladoria");
    expect(screen.queryByRole("link", { name: "Diligências" })).not.toBeInTheDocument();
    a.unmount();
    auth.papeis = ["advogado"];
    const b = abrir("/controladoria");
    expect(screen.getByRole("link", { name: "Diligências" })).toBeInTheDocument();
    b.unmount();
    auth.comercial = true;
    abrir("/comercial");
    expect(screen.getByRole("link", { name: "Atendimento comercial" })).toBeInTheDocument();
  });
  it("começa sem as telas pouco usadas, e mostra o número de mensagens do portal", () => {
    abrir("/ferramentas");
    expect(screen.getByRole("link", { name: "Ferramentas" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Marketing" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clientes e atendimentos" }));
    expect(screen.getByRole("link", { name: "Mensagens do portal" })).toHaveTextContent("3");
  });
  it("volta a mostrar quando a pessoa escolhe", () => {
    const { result } = renderHook(() => useMenuEscondido("u1"));
    expect(result.current.escondidos).toEqual(ESCONDIDOS_DE_INICIO);
    act(() => result.current.salvar([]));
    expect(result.current.escondidos).toEqual([]);
    abrir("/ferramentas");
    expect(screen.getByRole("link", { name: "Marketing" })).toBeInTheDocument();
  });
  it("troca de painel só aparece para a gestora, nos painéis", () => {
    const a = abrir("/");
    expect(screen.getByRole("navigation", { name: "Painéis" })).toBeInTheDocument();
    a.unmount();
    const b = abrir("/clientes");
    expect(screen.queryByRole("navigation", { name: "Painéis" })).not.toBeInTheDocument();
    b.unmount();
    auth.gestor = false;
    abrir("/");
    expect(screen.queryByRole("navigation", { name: "Painéis" })).not.toBeInTheDocument();
  });
});
