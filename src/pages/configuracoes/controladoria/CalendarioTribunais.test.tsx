import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ insert: vi.fn(), linhas: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ eq: async () => ({ data: m.linhas, error: null }) }), insert: m.insert }) },
}));
import { CalendarioTribunais } from "./CalendarioTribunais";

beforeEach(() => { m.insert.mockReset().mockResolvedValue({ error: null }); m.linhas = []; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const abrir = (nome: RegExp) => {
  fireEvent.change(screen.getByLabelText("Buscar tribunal"), { target: { value: "tjmt" } });
  fireEvent.click(screen.getByRole("button", { name: nome }));
};

it("mostra o que falta conferir e grava o dia só para aquele tribunal, depois da confirmação", async () => {
  const confirmar = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
  const mudou = vi.fn();
  render(<CalendarioTribunais onMudou={mudou} />);
  abrir(/TJMT/);
  expect(screen.getByText("Só em notícia")).toBeTruthy();
  expect(screen.getByText("08/02/2027, Carnaval")).toBeTruthy();
  const botao = screen.getAllByRole("button", { name: "Conferi" })[0];
  fireEvent.click(botao);
  expect(m.insert).not.toHaveBeenCalled();
  fireEvent.click(botao);
  await waitFor(() => expect(mudou).toHaveBeenCalled());
  expect(confirmar).toHaveBeenCalledTimes(2);
  expect(m.insert).toHaveBeenCalledWith({ data: "2027-02-08", descricao: "Carnaval (TJMT)", tipo: "estadual", uf: "TJMT", cidade: null });
});

it("dia já conferido não pede de novo", async () => {
  m.linhas = [{ data: "2027-02-08", uf: "TJMT" }];
  render(<CalendarioTribunais />);
  abrir(/TJMT/);
  expect(await screen.findByText("Conferido")).toBeTruthy();
});
