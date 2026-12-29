import { useEffect, useRef, useState } from "react";
import { linhaDeTempo, nomePessoa, nomeSetor, quando, setorAtual, situacao } from "@/lib/central/central";
import type { Conversa, EstadoCentral } from "@/lib/central/tipos";
import type { Agir } from "./useCentral";

const MOTIVOS = ["Fechou contrato", "Assunto resolvido", "Achou o valor alto", "Não tem o direito", "Desistiu", "Não respondeu mais"];

export function PainelConversa({ estado, conversa: c, agora, agir, voltar, verFicha }: {
  estado: EstadoCentral; conversa: Conversa; agora: number; agir: Agir; voltar: () => void; verFicha: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [comoPessoa, setComoPessoa] = useState("");
  const [painel, setPainel] = useState<"" | "prontas" | "passar" | "encerrar">("");
  const [rascunho, setRascunho] = useState(c.rascunho?.texto ?? "");
  const fim = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const s = situacao(estado, c, agora);

  useEffect(() => { setRascunho(c.rascunho?.texto ?? ""); }, [c.rascunho]);
  useEffect(() => { const el = fim.current?.parentElement; if (el) el.scrollTop = el.scrollHeight; }, [c.mensagens.length, c.rascunho]);
  useEffect(() => { if (c.naoLidas) agir({ tipo: "lida", id: c.id }); }, [c.naoLidas, c.id, agir]);

  const alternar = (p: typeof painel) => setPainel(painel === p ? "" : p);
  const enviar = () => { if (!texto.trim()) return; agir({ tipo: "enviar", id: c.id, texto }); setTexto(""); setPainel(""); };
  const receber = (audio?: boolean) => {
    if (!audio && !comoPessoa.trim()) return;
    agir({ tipo: "receber", id: c.id, texto: audio ? "Áudio de 20 segundos" : comoPessoa, audio }); setComoPessoa("");
  };

  return (
    <section className="ca-conversa" aria-label={`Conversa com ${c.nome}`}>
      <header>
        <button type="button" className="ca-voltar" onClick={voltar} aria-label="Voltar para a lista">‹</button>
        <div><h2>{c.nome}</h2><p className={s}>{nomeSetor(estado, setorAtual(c))} · {linhaDeTempo(estado, c, s, agora) || "Em dia"}</p></div>
        <button type="button" className="ca-verficha" onClick={verFicha}>Ficha</button>
      </header>

      {c.passagem && (
        <div className="ca-faixa">
          <p>{nomePessoa(estado, c.passagem.dePessoaId)} passou para {nomeSetor(estado, c.passagem.paraSetorId)}{c.passagem.paraPessoaId ? `, para ${nomePessoa(estado, c.passagem.paraPessoaId)}` : ""}. Fica com {nomePessoa(estado, c.responsavelId)} até alguém assumir.</p>
          <button type="button" className="ca-pri" onClick={() => agir({ tipo: "assumir", id: c.id })}>Assumir</button>
        </div>
      )}
      {c.encerrada && (
        <div className="ca-faixa"><p>Encerrada: {c.encerrada.motivo}. Se a pessoa escrever, ela reabre sozinha.</p>
          <button type="button" onClick={() => agir({ tipo: "reabrir", id: c.id })}>Reabrir</button></div>
      )}

      <div className="ca-msgs" aria-live="polite">
        {c.mensagens.map((m) => m.de === "aviso"
          ? <p key={m.id} className="ca-aviso">{m.texto}</p>
          : <div key={m.id} className={`ca-msg ${m.de}`}>
              {m.tipo === "audio" && <b>Áudio</b>}
              <p>{m.texto}</p><small>{m.autor ? `${m.autor}, ` : ""}{quando(m.em)}</small>
            </div>)}
        {!c.encerrada && c.roboParado && s !== "esperando" && <p className="ca-aviso">O robô parou aqui: {c.roboParado}. Agora é com uma pessoa.</p>}
        {!c.encerrada && c.rascunho && (
          <div className="ca-rascunho">
            <label htmlFor="ca-rascunho"><b>Rascunho do robô.</b> Só você vê.</label>
            <textarea id="ca-rascunho" rows={3} value={rascunho} onChange={(e) => setRascunho(e.target.value)} />
            <div className="ca-linha">
              <button type="button" className="ca-pri" disabled={!rascunho.trim()} onClick={() => agir({ tipo: "aprovar_rascunho", id: c.id, texto: rascunho })}>Aprovar e enviar</button>
              <button type="button" onClick={() => agir({ tipo: "descartar_rascunho", id: c.id })}>Descartar</button>
            </div>
          </div>
        )}
        <div ref={fim} />
      </div>

      {painel === "prontas" && (
        <div className="ca-gaveta" role="group" aria-label="Respostas prontas">
          {estado.prontas.length === 0 && <p>Crie as suas em Ajustes.</p>}
          {estado.prontas.map((r) => <button key={r.id} type="button" onClick={() => { setTexto(texto ? `${texto}\n${r.texto}` : r.texto); setPainel(""); campo.current?.focus(); }}><strong>{r.titulo}</strong><span>{r.texto}</span></button>)}
        </div>
      )}
      {painel === "passar" && <Passar estado={estado} c={c} agir={agir} fechar={() => setPainel("")} />}
      {painel === "encerrar" && (
        <div className="ca-gaveta" role="group" aria-label="Motivo para encerrar">
          <p>Por que encerrar?</p>
          <div className="ca-linha">{MOTIVOS.map((m) => <button key={m} type="button" onClick={() => { agir({ tipo: "encerrar", id: c.id, motivo: m }); setPainel(""); }}>{m}</button>)}</div>
        </div>
      )}

      <footer>
        <div className="ca-linha">
          <button type="button" aria-expanded={painel === "prontas"} onClick={() => alternar("prontas")}>Respostas prontas</button>
          <button type="button" aria-expanded={painel === "passar"} onClick={() => alternar("passar")}>Passar</button>
          {!c.encerrada && <button type="button" aria-expanded={painel === "encerrar"} onClick={() => alternar("encerrar")}>Encerrar</button>}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); enviar(); }}>
          <textarea id="ca-texto" ref={campo} rows={2} placeholder="Escreva a resposta" aria-label="Escreva a resposta" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button type="submit" className="ca-pri" disabled={!texto.trim()}>Enviar</button>
        </form>
        <details>
          <summary>Testar: escrever como {c.nome.split(" ")[0]}</summary>
          <form onSubmit={(e) => { e.preventDefault(); receber(); }}>
            <input id="ca-como-pessoa" placeholder="O que a pessoa responderia?" aria-label={`Escrever como ${c.nome}`} value={comoPessoa} onChange={(e) => setComoPessoa(e.target.value)} />
            <button type="submit" disabled={!comoPessoa.trim()}>Mandar</button>
            <button type="button" onClick={() => receber(true)}>Mandar áudio</button>
          </form>
        </details>
      </footer>
    </section>
  );
}

function Passar({ estado, c, agir, fechar }: { estado: EstadoCentral; c: Conversa; agir: Agir; fechar: () => void }) {
  const [setorId, setSetorId] = useState(setorAtual(c));
  const [pessoaId, setPessoaId] = useState("");
  const [recado, setRecado] = useState("");
  const pessoas = estado.pessoas.filter((p) => p.gestora || p.setorIds.includes(setorId));
  return (
    <form className="ca-gaveta" onSubmit={(e) => { e.preventDefault(); agir({ tipo: "passar", id: c.id, setorId, pessoaId: pessoaId || null, recado }); fechar(); }}>
      <label>Setor<select id="ca-passar-setor" value={setorId} onChange={(e) => { setSetorId(e.target.value); setPessoaId(""); }}>{estado.setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
      <label>Pessoa<select id="ca-passar-pessoa" value={pessoaId} onChange={(e) => setPessoaId(e.target.value)}><option value="">Quem puder primeiro</option>{pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      <label>Recado<input id="ca-passar-recado" placeholder="O que precisa ser feito" value={recado} onChange={(e) => setRecado(e.target.value)} /></label>
      <div className="ca-linha"><button type="submit" className="ca-pri">Passar a conversa</button><button type="button" onClick={fechar}>Cancelar</button></div>
    </form>
  );
}
