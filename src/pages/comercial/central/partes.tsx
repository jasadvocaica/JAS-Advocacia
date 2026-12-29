import type { ReactNode } from "react";
import { estadoCurto, iniciais } from "@/lib/central/central";
import type { Conversa, EstadoCentral } from "@/lib/central/tipos";

/** Peças que se repetem nas telas da central. */
export const Avatar = ({ nome, menor }: { nome: string; menor?: boolean }) => <span className={`ca-av${menor ? " menor" : ""}`} aria-hidden="true">{iniciais(nome)}</span>;

export function Estado({ estado, c, agora, resto }: { estado: EstadoCentral; c: Conversa; agora: number; resto?: string }) {
  const { tom, texto } = estadoCurto(estado, c, agora);
  return <span className={`ca-estado ${tom}`}><span>{texto}</span>{resto && <span className="ca-resto">{resto}</span>}</span>;
}

export const Cabecalho = ({ titulo, sub, children }: { titulo: string; sub?: string; children?: ReactNode }) => (
  <header className="ca-cab"><div><h1>{titulo}</h1>{sub && <p>{sub}</p>}</div>{children}</header>
);
