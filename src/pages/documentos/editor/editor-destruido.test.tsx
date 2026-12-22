import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";

// Simula o momento em que o Tiptap já destruiu a instância do editor
// (schema = null): qualquer getHTML() lança "reading 'cached'". Era isso que
// derrubava as telas de nova peça e novo modelo com o papel timbrado ligado.
const editorDestruido = {
  isDestroyed: true,
  getHTML: () => {
    throw new TypeError("Cannot read properties of null (reading 'cached')");
  },
  setEditable: () => {
    throw new TypeError("editor destruído");
  },
  can: () => {
    throw new TypeError("editor destruído");
  },
};

vi.mock("@tiptap/react", async (orig) => {
  const real = await orig<typeof import("@tiptap/react")>();
  return {
    ...real,
    useEditor: () => editorDestruido,
    useEditorState: () => null,
    EditorContent: () => <div data-testid="conteudo" />,
  };
});

vi.mock("@/hooks/useTimbrado", () => ({
  useTimbrado: () => ({
    timbrado: {
      ativo: true,
      modo: "imagem_fundo",
      cabecalhoUrl: null,
      cabecalhoAlturaMm: 30,
      rodapeUrl: null,
      rodapeAlturaMm: 20,
      marcaDaguaUrl: null,
      marcaDaguaLarguraMm: 120,
      marcaDaguaOpacidade: 0.12,
      paginaInteiraUrl: "https://exemplo.test/timbrado.png",
      paginaInteiraMargemTopoMm: 55,
      paginaInteiraMargemBaseMm: 42,
      paginaInteiraMargemEsqMm: 25,
      paginaInteiraMargemDirMm: 20,
    },
    loading: false,
  }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const q = {
    select: () => q,
    eq: () => q,
    order: () => Promise.resolve({ data: [], error: null }),
  };
  return { supabase: { from: () => q } };
});

import { PecaEditor } from "./PecaEditor";
import { EditorJuridico } from "./EditorJuridico";

describe("editores com o Tiptap já destruído", () => {
  it("a peça não quebra a tela", () => {
    const { getByTestId } = render(<PecaEditor value="<p>texto</p>" onChange={() => {}} />);
    expect(getByTestId("conteudo")).toBeInTheDocument();
  });

  it("o modelo não quebra a tela, nem ao sair com salvamento automático", () => {
    const { getByTestId, unmount } = render(
      <EditorJuridico value="<p>texto</p>" onChange={() => {}} onAutosave={() => {}} />,
    );
    expect(getByTestId("conteudo")).toBeInTheDocument();
    expect(() => unmount()).not.toThrow();
  });
});
