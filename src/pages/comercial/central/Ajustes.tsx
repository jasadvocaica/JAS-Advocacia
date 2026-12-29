import { useEffect, useState, type ReactNode } from "react";
import { motivoParaNaoApagar, mover, novoId } from "@/lib/central/central";
import type { EstadoCentral } from "@/lib/central/tipos";
import type { Agir } from "./useCentral";

type Chave = "setores" | "pessoas" | "etapas" | "etiquetas" | "teses" | "prontas";
type ComId = { id: string };

function Apagar({ nome, impede, apagar }: { nome: string; impede: string | null; apagar: () => void }) {
  const [certeza, setCerteza] = useState(false);
  const [motivo, setMotivo] = useState("");
  useEffect(() => { if (!certeza) return; const t = setTimeout(() => setCerteza(false), 5000); return () => clearTimeout(t); }, [certeza]);
  return <>
    <button type="button" className={`ca-apagar${certeza ? " certeza" : ""}`} aria-label={`Apagar ${nome}`} onClick={() => { if (impede) { setMotivo(impede); return; } if (certeza) apagar(); else setCerteza(true); }}>{certeza ? "Apagar mesmo?" : "Apagar"}</button>
    {motivo && <p className="ca-motivo" role="status">{motivo}</p>}
  </>;
}

function Bloco({ titulo, ajuda, children }: { titulo: string; ajuda: string; children: ReactNode }) {
  return <section className="ca-bloco"><h2>{titulo}</h2><p>{ajuda}</p>{children}</section>;
}

function Novo({ rotulo, criar }: { rotulo: string; criar: (nome: string) => void }) {
  const [nome, setNome] = useState("");
  return <form className="ca-linha ca-novo" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) { criar(nome.trim()); setNome(""); } }}>
    <input placeholder={rotulo} aria-label={rotulo} value={nome} onChange={(e) => setNome(e.target.value)} /><button type="submit" disabled={!nome.trim()}>Criar</button>
  </form>;
}

export function Ajustes({ estado: e, agir }: { estado: EstadoCentral; agir: Agir }) {
  const [teseId, setTeseId] = useState(e.teses[0]?.id ?? "");
  const mudar = (f: (x: EstadoCentral) => EstadoCentral) => agir({ tipo: "ajustar", mudar: f });
  const item = <K extends Chave>(k: K, id: string, p: Partial<EstadoCentral[K][number]>) => mudar((x) => ({ ...x, [k]: (x[k] as ComId[]).map((i) => (i.id === id ? { ...i, ...p } : i)) }));
  const tirar = (k: Chave, id: string) => mudar((x) => ({ ...x, [k]: (x[k] as ComId[]).filter((i) => i.id !== id) }));
  const criar = (k: Chave, dados: object) => mudar((x) => { const [y, id] = novoId(x, k); return { ...y, [k]: [...(y[k] as ComId[]), { id, ...dados }] }; });
  const ordem = (k: Chave, i: number, d: number) => mudar((x) => ({ ...x, [k]: mover(x[k] as ComId[], i, i + d) }));
  const setas = (k: Chave, i: number, n: number, nome: string) => <span className="ca-setas">
    <button type="button" disabled={i === 0} aria-label={`Subir ${nome}`} onClick={() => ordem(k, i, -1)}>↑</button>
    <button type="button" disabled={i === n - 1} aria-label={`Descer ${nome}`} onClick={() => ordem(k, i, 1)}>↓</button></span>;
  const tese = e.teses.find((t) => t.id === teseId) ?? e.teses[0];
  const perguntas = (f: (p: { id: string; texto: string }[]) => { id: string; texto: string }[]) => tese && mudar((x) => ({ ...x, teses: x.teses.map((t) => (t.id === tese.id ? { ...t, perguntas: f(t.perguntas) } : t)) }));
  const robo = (p: Partial<EstadoCentral["robo"]>) => mudar((x) => ({ ...x, robo: { ...x.robo, ...p } }));

  return (
    <div className="ca-ajustes">
      <Bloco titulo="Setores e tempo de resposta" ajuda="Passou do tempo, a conversa sobe para “Sem retorno do escritório”.">
        {e.setores.map((s, i) => <div key={s.id} className="ca-reg">
          <input id={`ca-s-${s.id}`} aria-label="Nome do setor" value={s.nome} onChange={(ev) => item("setores", s.id, { nome: ev.target.value })} />
          <label className="ca-min"><input id={`ca-sm-${s.id}`} type="number" min={1} max={10080} aria-label={`Minutos do setor ${s.nome}`} value={s.prazoMin} onChange={(ev) => item("setores", s.id, { prazoMin: Math.min(10080, Math.max(1, Number(ev.target.value) || 1)) })} />min</label>
          {setas("setores", i, e.setores.length, s.nome)}
          <Apagar nome={s.nome} impede={motivoParaNaoApagar(e, "setor", s.id)} apagar={() => tirar("setores", s.id)} />
        </div>)}
        <Novo rotulo="Novo setor" criar={(nome) => criar("setores", { nome, prazoMin: 60 })} />
      </Bloco>

      <Bloco titulo="Pessoas" ajuda="Cada pessoa vê só os setores marcados. A gestora vê tudo.">
        {e.pessoas.map((p) => <div key={p.id} className="ca-reg ca-pessoa">
          <input id={`ca-p-${p.id}`} aria-label="Nome da pessoa" value={p.nome} onChange={(ev) => item("pessoas", p.id, { nome: ev.target.value })} />
          {!p.gestora && <Apagar nome={p.nome} impede={motivoParaNaoApagar(e, "pessoa", p.id)} apagar={() => tirar("pessoas", p.id)} />}
          {p.gestora ? <p>Gestora, vê todos os setores.</p> : <div className="ca-linha">{e.setores.map((s) => <button key={s.id} type="button" className="ca-etq" aria-pressed={p.setorIds.includes(s.id)}
            onClick={() => item("pessoas", p.id, { setorIds: p.setorIds.includes(s.id) ? p.setorIds.filter((x) => x !== s.id) : [...p.setorIds, s.id] })}>{s.nome}</button>)}</div>}
        </div>)}
        <Novo rotulo="Nova pessoa" criar={(nome) => criar("pessoas", { nome, gestora: false, setorIds: [] })} />
      </Bloco>

      <Bloco titulo="Teses e perguntas" ajuda="O robô usa estas perguntas, nesta ordem, para escrever os rascunhos.">
        <select id="ca-aj-tese" aria-label="Tese para editar" value={tese?.id ?? ""} onChange={(ev) => setTeseId(ev.target.value)}>{e.teses.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select>
        {tese && <div key={tese.id}>
          <div className="ca-reg"><input id="ca-t-nome" aria-label="Nome da tese" value={tese.nome} onChange={(ev) => item("teses", tese.id, { nome: ev.target.value })} />
            <Apagar nome={tese.nome} impede={motivoParaNaoApagar(e, "tese", tese.id)} apagar={() => tirar("teses", tese.id)} /></div>
          <label className="ca-campo">Palavras que mostram que é esta tese, separadas por vírgula<textarea id="ca-t-palavras" rows={2} value={tese.palavras} onChange={(ev) => item("teses", tese.id, { palavras: ev.target.value })} /></label>
          {tese.perguntas.map((p, i) => <div key={p.id} className="ca-reg">
            <textarea id={`ca-tp-${p.id}`} rows={2} aria-label={`Pergunta ${i + 1}`} value={p.texto} onChange={(ev) => perguntas((l) => l.map((x) => (x.id === p.id ? { ...x, texto: ev.target.value } : x)))} />
            <span className="ca-setas"><button type="button" disabled={i === 0} aria-label={`Subir pergunta ${i + 1}`} onClick={() => perguntas((l) => mover(l, i, i - 1))}>↑</button>
              <button type="button" disabled={i === tese.perguntas.length - 1} aria-label={`Descer pergunta ${i + 1}`} onClick={() => perguntas((l) => mover(l, i, i + 1))}>↓</button></span>
            <Apagar nome={`pergunta ${i + 1}`} impede={null} apagar={() => perguntas((l) => l.filter((x) => x.id !== p.id))} />
          </div>)}
          <Novo rotulo="Nova pergunta" criar={(texto) => mudar((x) => { const [y, id] = novoId(x, "q"); return { ...y, teses: y.teses.map((t) => (t.id === tese.id ? { ...t, perguntas: [...t.perguntas, { id, texto }] } : t)) }; })} />
        </div>}
        <Novo rotulo="Nova tese" criar={(nome) => { setTeseId(`teses-${e.contador + 1}`); criar("teses", { nome, palavras: "", perguntas: [] }); }} />
      </Bloco>

      <Bloco titulo="Respostas prontas" ajuda="Aparecem na conversa, e você ainda pode mudar antes de enviar.">
        {e.prontas.map((r) => <div key={r.id} className="ca-reg ca-pronta">
          <input id={`ca-r-${r.id}`} aria-label="Título" value={r.titulo} onChange={(ev) => item("prontas", r.id, { titulo: ev.target.value })} />
          <Apagar nome={r.titulo} impede={null} apagar={() => tirar("prontas", r.id)} />
          <textarea id={`ca-rt-${r.id}`} rows={3} aria-label={`Texto de ${r.titulo}`} value={r.texto} onChange={(ev) => item("prontas", r.id, { texto: ev.target.value })} />
        </div>)}
        <Novo rotulo="Nova resposta pronta" criar={(titulo) => criar("prontas", { titulo, texto: "" })} />
      </Bloco>

      <Bloco titulo="Robô" ajuda="Neste teste ele é simulado: segue regras simples, sem inteligência artificial.">
        <label className="ca-check"><input id="ca-rb-rasc" type="checkbox" checked={e.robo.rascunhos} onChange={(ev) => robo({ rascunhos: ev.target.checked })} />Escrever rascunhos para eu aprovar</label>
        <label className="ca-check"><input id="ca-rb-audio" type="checkbox" checked={e.robo.pararNoAudio} onChange={(ev) => robo({ pararNoAudio: ev.target.checked })} />Parar no primeiro áudio</label>
        <label className="ca-check"><input id="ca-rb-bv" type="checkbox" checked={e.robo.boasVindas} onChange={(ev) => robo({ boasVindas: ev.target.checked })} />Dar as boas-vindas sozinho</label>
        <label className="ca-campo">Boas-vindas<textarea id="ca-rb-tbv" rows={2} value={e.robo.textoBoasVindas} onChange={(ev) => robo({ textoBoasVindas: ev.target.value })} /></label>
        <label className="ca-campo">Palavras que chamam uma pessoa, separadas por vírgula<textarea id="ca-rb-pal" rows={2} value={e.robo.palavrasParaPessoa} onChange={(ev) => robo({ palavrasParaPessoa: ev.target.value })} /></label>
        <label className="ca-campo">Quando acabam as perguntas<textarea id="ca-rb-fim" rows={2} value={e.robo.textoFim} onChange={(ev) => robo({ textoFim: ev.target.value })} /></label>
      </Bloco>

      <Bloco titulo="Etapas do funil" ajuda="O nome e a ordem são seus.">
        {e.etapas.map((x, i) => <div key={x.id} className="ca-reg">
          <input id={`ca-e-${x.id}`} aria-label="Nome da etapa" value={x.nome} onChange={(ev) => item("etapas", x.id, { nome: ev.target.value })} />
          {setas("etapas", i, e.etapas.length, x.nome)}
          <Apagar nome={x.nome} impede={motivoParaNaoApagar(e, "etapa", x.id)} apagar={() => tirar("etapas", x.id)} />
        </div>)}
        <Novo rotulo="Nova etapa" criar={(nome) => criar("etapas", { nome })} />
      </Bloco>

      <Bloco titulo="Etiquetas e retomada" ajuda="Se a pessoa não responder, a conversa volta para “Chamar hoje” sozinha.">
        <label className="ca-check ca-dias">Voltar depois de<input id="ca-dias" type="number" min={1} max={60} value={e.diasParaRetomar} onChange={(ev) => { const n = Math.min(60, Math.max(1, Number(ev.target.value) || 1)); mudar((x) => ({ ...x, diasParaRetomar: n })); }} />dias</label>
        {e.etiquetas.map((x) => <div key={x.id} className="ca-reg">
          <input id={`ca-g-${x.id}`} aria-label="Nome da etiqueta" value={x.nome} onChange={(ev) => item("etiquetas", x.id, { nome: ev.target.value })} />
          <Apagar nome={x.nome} impede={null} apagar={() => mudar((y) => ({ ...y, etiquetas: y.etiquetas.filter((g) => g.id !== x.id), conversas: y.conversas.map((c) => ({ ...c, etiquetaIds: c.etiquetaIds.filter((g) => g !== x.id) })) }))} />
        </div>)}
        <Novo rotulo="Nova etiqueta" criar={(nome) => criar("etiquetas", { nome: nome.toUpperCase() })} />
      </Bloco>
    </div>
  );
}
