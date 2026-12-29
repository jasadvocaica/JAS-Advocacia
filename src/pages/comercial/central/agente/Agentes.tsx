import { useState } from "react";
import { novoId } from "@/lib/central/central";
import type { EstadoCentral } from "@/lib/central/tipos";
import type { Agir } from "../useCentral";
import { ConfigAgente } from "./ConfigAgente";
import { ConfigRoteiro } from "./ConfigRoteiro";
import { EnsaioAgente } from "./EnsaioAgente";
import { Ligacoes } from "./Ligacoes";
import type { LigacaoAgente } from "./ligacao";
import { useAgentes, type PrepararAgentes } from "./useAgentes";
import "./agente.css";

type Parte = "testar" | "agente" | "teses" | "ligar";
const PARTES: [Parte, string][] = [["testar", "Testar"], ["agente", "Agentes"], ["teses", "Teses e valores"], ["ligar", "O que ligar"]];

/** Agentes de atendimento: um por setor, com um roteiro por tese. Nada aqui envia mensagem a alguém. */
export function Agentes({ estado, agir, ligacao, preparar }: { estado: EstadoCentral; agir: Agir; ligacao?: LigacaoAgente; preparar?: PrepararAgentes }) {
  const { config, setConfig, situacao, conferir } = useAgentes(estado.setores[0].id, preparar, ligacao);
  const [parte, setParte] = useState<Parte>("testar");
  const [setorId, setSetorId] = useState(estado.setores[0].id);
  const [teseId, setTeseId] = useState(estado.teses[0]?.id ?? "");
  const criarSetor = (nome: string) => {
    const id = novoId(estado, "setores")[1];
    agir({ tipo: "ajustar", mudar: (e) => ({ ...novoId(e, "setores")[0], setores: [...e.setores, { id, nome, prazoMin: 60 }] }) });
    setSetorId(id);
  };
  return <div className="ag">
    <nav className="ag-abas" aria-label="Partes da agente">{PARTES.map(([id, nome]) => <button key={id} type="button" aria-current={parte === id ? "page" : undefined} onClick={() => setParte(id)}>{nome}</button>)}</nav>
    {parte === "testar" && <EnsaioAgente estado={estado} config={config} ligacao={ligacao} comIA={!!(ligacao && situacao?.openai)} />}
    {parte === "agente" && <ConfigAgente estado={estado} config={config} mudar={setConfig} setorId={setorId} setSetorId={setSetorId} criarSetor={criarSetor} />}
    {parte === "teses" && <ConfigRoteiro estado={estado} agir={agir} config={config} mudar={setConfig} teseId={teseId} setTeseId={setTeseId} />}
    {parte === "ligar" && <Ligacoes estado={estado} agir={agir} config={config} setConfig={setConfig} situacao={situacao} conferir={conferir} ligacao={ligacao} />}
  </div>;
}
