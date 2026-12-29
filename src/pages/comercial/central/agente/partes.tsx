import { useEffect, useId, useState, type ReactNode } from "react";

export function Secao({ titulo, ajuda, children }: { titulo: string; ajuda?: string; children: ReactNode }) {
  return <section className="ag-secao"><header><h3>{titulo}</h3>{ajuda && <p>{ajuda}</p>}</header><div>{children}</div></section>;
}

export function Campo({ rotulo, valor, mudar, linhas, tipo, dica, ajuda }: { rotulo: string; valor: string; mudar: (v: string) => void; linhas?: number; tipo?: "dinheiro"; dica?: string; ajuda?: string }) {
  const id = useId();
  return <div className="ag-campo"><label htmlFor={id}>{rotulo}</label>
    {linhas ? <textarea id={id} rows={linhas} value={valor} placeholder={dica} onChange={(e) => mudar(e.target.value)} />
      : <input id={id} value={valor} placeholder={dica} inputMode={tipo === "dinheiro" ? "decimal" : undefined} onChange={(e) => mudar(e.target.value)} />}
    {ajuda && <small>{ajuda}</small>}</div>;
}

/** Valor em reais: o texto digitado fica como está, e o número só muda quando faz sentido. */
export function Dinheiro({ rotulo, valor, mudar }: { rotulo: string; valor: number | null; mudar: (v: number | null) => void }) {
  const [t, setT] = useState(valor === null ? "" : String(valor).replace(".", ","));
  return <Campo rotulo={rotulo} tipo="dinheiro" valor={t} mudar={(v) => { setT(v); const n = Number(v.replace(/\./g, "").replace(",", ".")); mudar(v.trim() && Number.isFinite(n) && n >= 0 ? n : null); }} />;
}

export function Chave({ rotulo, ajuda, ligado, mudar }: { rotulo: string; ajuda?: string; ligado: boolean; mudar: (v: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={ligado} className="ag-chave" onClick={() => mudar(!ligado)}>
    <span><b>{rotulo}</b>{ajuda && <small>{ajuda}</small>}</span><i aria-hidden="true" /></button>;
}

export function Escolha<T extends string>({ rotulo, valor, opcoes, mudar }: { rotulo: string; valor: T; opcoes: { id: T; nome: string; ajuda: string }[]; mudar: (v: T) => void }) {
  const nome = useId();
  return <div className="ag-escolha" role="radiogroup" aria-label={rotulo}>
    {opcoes.map((o) => <label key={o.id} className={valor === o.id ? "on" : ""}><input type="radio" name={nome} checked={valor === o.id} onChange={() => mudar(o.id)} /><span><b>{o.nome}</b><small>{o.ajuda}</small></span></label>)}
  </div>;
}

export function Tirar({ nome, tirar }: { nome: string; tirar: () => void }) {
  const [certeza, setCerteza] = useState(false);
  useEffect(() => { if (!certeza) return; const t = setTimeout(() => setCerteza(false), 5000); return () => clearTimeout(t); }, [certeza]);
  return <button type="button" className="ag-tirar" aria-label={`Tirar ${nome}`} onClick={() => (certeza ? tirar() : setCerteza(true))}>{certeza ? "Tirar mesmo?" : "Tirar"}</button>;
}

export function Criar({ rotulo, criar, botao = "Criar" }: { rotulo: string; criar: (t: string) => void; botao?: string }) {
  const [t, setT] = useState("");
  return <form className="ag-criar" onSubmit={(e) => { e.preventDefault(); if (t.trim()) { criar(t.trim()); setT(""); } }}>
    <input aria-label={rotulo} placeholder={rotulo} value={t} onChange={(e) => setT(e.target.value)} /><button type="submit" disabled={!t.trim()}>{botao}</button></form>;
}

export function Frases({ nome, itens, mudar, novo }: { nome: string; itens: string[]; mudar: (l: string[]) => void; novo: string }) {
  return <>{itens.map((x, i) => <div key={i} className="ag-item"><input aria-label={`${nome} ${i + 1}`} value={x} onChange={(e) => mudar(itens.map((y, j) => (j === i ? e.target.value : y)))} />
    <Tirar nome={x || `${nome} ${i + 1}`} tirar={() => mudar(itens.filter((_, j) => j !== i))} /></div>)}
    <Criar rotulo={novo} criar={(t) => mudar([...itens, t])} /></>;
}
