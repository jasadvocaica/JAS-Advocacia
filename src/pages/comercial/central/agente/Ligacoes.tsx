import { useState } from "react";
import { reais, validarConfig, type ConfigAgentes } from "@/lib/central/agente";
import type { EstadoCentral } from "@/lib/central/tipos";
import type { Agir } from "../useCentral";
import type { LigacaoAgente, SituacaoLigacoes } from "./ligacao";
import { Secao } from "./partes";

const PASSOS: { id: keyof Omit<SituacaoLigacoes, "gastoMes">; nome: string; o: string }[] = [
  { id: "banco", nome: "Supabase", o: "É o banco do sistema. Sem ele, nada fica guardado de verdade." },
  { id: "openai", nome: "Chave da OpenAI", o: "Vai direto no cofre do Supabase, com o nome OPENAI_API_KEY. Nunca mande por mensagem." },
  { id: "whatsapp", nome: "WhatsApp oficial", o: "Um número que nunca foi usado no WhatsApp, a conta da empresa na Meta e um cartão para as cobranças da Meta." },
  { id: "zapsign", nome: "ZapSign", o: "Um plano com acesso por API. A chave também vai no cofre do Supabase." },
];

export function Ligacoes({ estado, agir, config, setConfig, situacao, conferir, ligacao }: {
  estado: EstadoCentral; agir: Agir; config: ConfigAgentes; setConfig: (c: ConfigAgentes) => void; situacao: SituacaoLigacoes | null; conferir: () => Promise<SituacaoLigacoes | null>; ligacao?: LigacaoAgente;
}) {
  const [aviso, setAviso] = useState("");
  const [colar, setColar] = useState("");
  const [copia, setCopia] = useState("");
  const tentar = async (f: () => Promise<string>) => { setAviso("Um momento…"); try { setAviso(await f()); } catch (e) { setAviso((e as Error).message); } };
  const copiar = async () => {
    // Leva as perguntas junto: elas moram nas teses da central, não na configuração da agente.
    const t = JSON.stringify({ agentes: config, setores: estado.setores, teses: estado.teses });
    setCopia(t);
    try { await navigator.clipboard.writeText(t); setAviso("Configuração copiada."); } catch { setAviso("Copie o texto abaixo."); }
  };
  const usar = () => {
    try {
      const x = JSON.parse(colar) as { agentes: ConfigAgentes; setores: EstadoCentral["setores"]; teses: EstadoCentral["teses"] };
      const c = validarConfig(x.agentes);
      const texto = (v: unknown) => typeof v === "string";
      const teses = x.teses.every((t) => texto(t.id) && texto(t.nome) && texto(t.palavras) && Array.isArray(t.documentos) && Array.isArray(t.retornos) && Array.isArray(t.perguntas) && t.perguntas.every((p) => texto(p.id) && texto(p.texto)));
      if (!teses || !x.teses.length || !x.setores.length || !x.setores.every((s) => texto(s.id) && texto(s.nome) && Number.isFinite(s.prazoMin))) throw new Error();
      agir({ tipo: "ajustar", mudar: (e) => ({ ...e,
        setores: [...x.setores, ...e.setores.filter((s) => !x.setores.some((y) => y.id === s.id))],
        teses: [...x.teses, ...e.teses.filter((t) => !x.teses.some((y) => y.id === t.id))] }) });
      setConfig(c); setColar(""); setAviso("Pronto, a configuração foi trazida.");
    } catch { setAviso("Este texto não é uma configuração da agente. Nada mudou."); }
  };
  return <div className="ag-corpo ag-ligar">
    <Secao titulo="O que ligar, nesta ordem" ajuda="A agente já está montada. Cada passo libera uma parte.">
      <ol>{PASSOS.map((p, i) => <li key={p.id}><b className="ag-num">{i + 1}</b><div><b>{p.nome}</b><p>{p.o}</p></div><span className={situacao?.[p.id] ? "ag-ponto on" : "ag-ponto"}>{situacao?.[p.id] ? "Ligado" : "Falta ligar"}</span></li>)}</ol>
      {ligacao && <button type="button" onClick={() => void tentar(async () => ((await conferir()) ? "Conferido agora." : "O servidor da agente ainda não respondeu."))}>Conferir de novo</button>}
      {situacao && <p className="ag-nota">Gasto de IA neste mês: {reais(situacao.gastoMes)}</p>}
    </Secao>
    <Secao titulo="Guardar a configuração" ajuda="Perguntas, honorários e textos. Sem nenhum dado de cliente.">
      {ligacao && situacao?.banco && <div className="ag-item">
        <button type="button" className="ag-pri" onClick={() => void tentar(async () => { await ligacao.guardar(config); return "Guardada no sistema."; })}>Guardar no sistema</button>
        <button type="button" onClick={() => void tentar(async () => { const c = await ligacao.ler(); if (!c) return "Ainda não há nada guardado no sistema."; setConfig(validarConfig(c)); return "Trouxe a última versão guardada."; })}>Trazer do sistema</button></div>}
      <button type="button" onClick={() => void copiar()}>Copiar a configuração</button>
      {copia && <textarea rows={3} readOnly aria-label="Configuração copiada" value={copia} onFocus={(e) => e.target.select()} />}
      <details className="ag-cond"><summary>Trazer uma configuração copiada</summary>
        <textarea rows={3} aria-label="Colar a configuração" placeholder="Cole aqui o texto copiado" value={colar} onChange={(e) => setColar(e.target.value)} />
        <button type="button" disabled={!colar.trim()} onClick={usar}>Usar esta</button></details>
      <p role="status" className="ag-nota">{aviso}</p>
    </Secao>
  </div>;
}
