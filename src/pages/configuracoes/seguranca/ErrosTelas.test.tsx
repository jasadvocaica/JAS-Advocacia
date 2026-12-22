import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const linhas = [
  {
    id: "1",
    criado_em: "2026-12-22T02:00:00Z",
    rota: "/documentos/pecas/novo",
    mensagem: "Falha de teste",
    stack: "Error: Falha de teste",
    component_stack: null,
  },
];

vi.mock("@/integrations/supabase/client", () => {
  const q = {
    select: () => q,
    eq: () => q,
    gte: () => q,
    order: () => q,
    limit: () => Promise.resolve({ data: linhas, error: null }),
  };
  return { supabase: { from: () => q } };
});

import { ErrosTelas } from "./ErrosTelas";

describe("ErrosTelas", () => {
  it("mostra a tela e a mensagem de cada erro", async () => {
    render(<ErrosTelas />);
    expect(await screen.findByText("/documentos/pecas/novo")).toBeInTheDocument();
    expect(screen.getByText("Falha de teste")).toBeInTheDocument();
  });
});
