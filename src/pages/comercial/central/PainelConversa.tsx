import { useEffect, useRef, useState } from "react";
import { ativas, diaAs, dividir, documentosQueFaltam, eu, linhaDeTempo, nomePessoa, nomeSetor, noHorario, quando, resumo, semAcento, setorAtual, situacao, teseDa } from "@/lib/central/central";
import type { Conversa, EstadoCentral, Mensagem } from "@/lib/central/tipos";
import type { Agir } from "./useCentral";
import { paraCampo } from "./datas";

export function PainelConversa({ estado, conversa: c, agora, agir, voltar, verFicha }: {
  estado: EstadoCentral; conversa: Conversa; agora: number; agir: Agir; voltar: () => void; verFicha: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [comoPessoa, setComoPessoa] = useState("");
  const [painel, setPainel] = useState<"" | "prontas" | "programar" | "passar" | "mais" | "encerrar" | "resumo">("");
  const [rascunho, setRascunho] = useState(c.rascunho?.texto ?? "");
  const fim = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const [busca, setBusca] = useState<string | null>(null);
  const s = situacao(estado, c, agora);
  const posso = eu(estado).responde;
  const paradas = c.programadas.filter((p) => p.parada);
  const prontasParaSair = ativas(c);
  const partes = dividir(texto).length;
  const faltam = documentosQueFaltam(estado, c);
  const b = semAcento((busca ?? "").trim());
  const mensagens = b ? c.mensagens.filter((m) => semAcento(`${m.texto} ${m.transcricao ?? ""}`).includes(b)) : c.mensagens;
  const inserir = (t: string) => { setTexto(texto ? `${texto}\n\n${t}` : t); setPainel(""); campo.current?.focus(); };

  useEffect(() => { setRascunho(c.rascunho?.texto ?? ""); }, [c.rascunho]);
  useEffect(() => { const el = fim.current?.parentElement; if (el) el.scrollTop = el.scrollHeight; }, [c.mensagens.length, c.rascunho]);
  useEffect(() => { if (c.naoLidas) agir({ tipo: "lida", id: c.id }); }, [c.naoLidas, c.id, agir]);

  const alternar = (p: typeof painel) => setPainel(painel === p ? "" : p);
  const enviar = () => { if (!texto.trim()) return; agir({ tipo: "enviar", id: c.id, texto }); setTexto(""); setPainel(""); };
  const receber = (o: "texto" | "audio" | "foto" | "documento") => {
    const t = comoPessoa.trim();
    if (o === "texto" && !t) return;
    if (o === "foto" || o === "documento") agir({ tipo: "receber", id: c.id, texto: t || (o === "foto" ? "Foto do documento.jpg" : "Arquivo recebido.pdf"), formato: o });
    else agir({ tipo: "receber", id: c.id, texto: t, audio: o === "audio" });
    setComoPessoa("");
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
          {posso && <button type="button" className="ca-pri" onClick={() => agir({ tipo: "assumir", id: c.id })}>Assumir</button>}
        </div>
      )}
      {c.encerrada && (
        <div className="ca-faixa"><p>Encerrada: {c.encerrada.motivo}. Se a pessoa escrever, ela reabre sozinha.</p>
          <button type="button" onClick={() => agir({ tipo: "reabrir", id: c.id })}>Reabrir</button></div>
      )}

      {paradas.length > 0 && !c.encerrada && (
        <div className="ca-faixa ca-parada">
          <p>A pessoa respondeu. {paradas.length === 1 ? "1 mensagem programada ficou parada" : `${paradas.length} mensagens programadas ficaram paradas`}.</p>
          <div className="ca-linha">
            <button type="button" onClick={() => agir({ tipo: "cancelar_programada", id: c.id, programadaId: null })}>Apagar</button>
            <button type="button" onClick={() => agir({ tipo: "retomar_programadas", id: c.id })}>Programar de novo</button>
          </div>
        </div>
      )}
      {busca !== null && (
        <div className="ca-buscar">
          <input id="ca-busca-conversa" type="search" autoFocus placeholder="Procurar nesta conversa" aria-label="Procurar nesta conversa" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <button type="button" onClick={() => setBusca(null)}>Fechar</button>
        </div>
      )}

      <div className="ca-msgs" aria-live="polite">
        {b && <p className="ca-aviso">{mensagens.length === 0 ? "Nada encontrado nesta conversa." : mensagens.length === 1 ? "1 mensagem encontrada" : `${mensagens.length} mensagens encontradas`}</p>}
        {mensagens.map((m) => m.de === "aviso"
          ? <p key={m.id} className="ca-aviso">{m.texto}</p>
          : <div key={m.id} className={`ca-msg ${m.de}`}>
              <Corpo m={m} />
              {m.de === "pessoa" && (m.tipo === "foto" || m.tipo === "documento") && faltam.length > 0 && (
                <select aria-label={`Guardar ${m.texto} como`} value="" onChange={(e) => e.target.value && agir({ tipo: "documento", id: c.id, documentoId: e.target.value })}>
                  <option value="">Guardar como…</option>{faltam.map((d) => <option key={d.id} value={d.id}>{d.texto}</option>)}
                </select>
              )}
              <small>{m.autor ? `${m.autor}, ` : ""}{quando(m.em)}</small>
            </div>)}
        {!b && !c.encerrada && c.roboParado && s !== "esperando" && <p className="ca-aviso">O robô parou aqui: {c.roboParado}. Agora é com uma pessoa.</p>}
        {!b && prontasParaSair.map((p) => (
          <div key={p.id} className="ca-msg escritorio ca-futura">
            <p>{p.texto}</p><small>Sai {quando(p.em)}, se a pessoa não responder antes</small>
            <button type="button" className="ca-link" onClick={() => agir({ tipo: "cancelar_programada", id: c.id, programadaId: p.id })}>Cancelar envio</button>
          </div>
        ))}
        {!b && posso && !c.encerrada && c.rascunho && (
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
          {estado.prontas.map((r) => <button key={r.id} type="button" onClick={() => inserir(r.texto)}><strong>{r.titulo}</strong><span>{r.texto}</span></button>)}
        </div>
      )}
      {painel === "passar" && <Passar estado={estado} c={c} agir={agir} fechar={() => setPainel("")} />}
      {painel === "programar" && <Programar estado={estado} c={c} agora={agora} agir={agir} texto={texto} fechar={(limpar) => { setPainel(""); if (limpar) setTexto(""); }} />}
      {painel === "resumo" && (
        <div className="ca-gaveta" role="group" aria-label="Resumo do caso">
          <p className="ca-resumo">{resumo(estado, c)}</p>
          <div className="ca-linha"><button type="button" onClick={() => { agir({ tipo: "nota", id: c.id, texto: resumo(estado, c) }); setPainel(""); }}>Guardar nas notas</button><button type="button" onClick={() => setPainel("")}>Fechar</button></div>
        </div>
      )}
      {painel === "mais" && (
        <div className="ca-gaveta" role="group" aria-label="Mais opções">
          <div className="ca-linha">
            <button type="button" onClick={() => setPainel("resumo")}>Resumo do caso</button>
            <button type="button" onClick={() => { setBusca(""); setPainel(""); }}>Procurar na conversa</button>
            {posso && faltam.length > 0 && <button type="button" onClick={() => inserir(`Para seguir, preciso destes documentos: ${faltam.map((d) => d.texto.toLowerCase()).join(", ")}. Pode mandar foto por aqui.`)}>Pedir documentos que faltam</button>}
            {!c.ficha && <button type="button" onClick={() => { agir({ tipo: "robo", id: c.id, ligar: !!c.roboParado }); setPainel(""); }}>{c.roboParado ? "Ligar o robô de novo" : "Desligar o robô aqui"}</button>}
            {posso && !c.encerrada && <button type="button" onClick={() => setPainel("encerrar")}>Encerrar</button>}
          </div>
          {posso && estado.arquivos.length > 0 && <><p>Mandar um arquivo</p>
            <div className="ca-linha">{estado.arquivos.map((x) => <button key={x.id} type="button" onClick={() => { agir({ tipo: "enviar_arquivo", id: c.id, nome: x.nome }); setPainel(""); }}>{x.nome}</button>)}</div></>}
        </div>
      )}
      {painel === "encerrar" && (
        <div className="ca-gaveta" role="group" aria-label="Motivo para encerrar">
          <p>Por que encerrar?</p>
          <div className="ca-linha">{["Assunto resolvido", ...(c.ficha ? [] : estado.motivos.map((m) => m.nome))].map((m) => <button key={m} type="button" onClick={() => { agir({ tipo: "encerrar", id: c.id, motivo: m }); setPainel(""); }}>{m}</button>)}</div>
        </div>
      )}

      <footer>
        <div className="ca-linha">
          {posso && <button type="button" aria-expanded={painel === "prontas"} onClick={() => alternar("prontas")}>Prontas</button>}
          {posso && <button type="button" aria-expanded={painel === "programar"} onClick={() => alternar("programar")}>Programar</button>}
          <button type="button" aria-expanded={painel === "passar"} onClick={() => alternar("passar")}>Passar</button>
          <button type="button" aria-expanded={painel === "mais"} onClick={() => alternar("mais")}>Mais</button>
        </div>
        {posso ? (
          <form onSubmit={(e) => { e.preventDefault(); enviar(); }}>
            <textarea id="ca-texto" ref={campo} rows={2} placeholder="Escreva a resposta" aria-label="Escreva a resposta" value={texto} onChange={(e) => setTexto(e.target.value)} />
            <button type="submit" className="ca-pri" disabled={!texto.trim()}>Enviar</button>
          </form>
        ) : <p className="ca-ajuda">{eu(estado).nome} acompanha, mas não responde. A gestora muda isso em Ajustes.</p>}
        {partes > 1 && <p className="ca-ajuda">Vai em {partes} mensagens curtas, uma depois da outra.</p>}
        <details>
          <summary>Testar: escrever como {c.nome.split(" ")[0]}</summary>
          <form onSubmit={(e) => { e.preventDefault(); receber("texto"); }}>
            <input id="ca-como-pessoa" placeholder="O que a pessoa responderia?" aria-label={`Escrever como ${c.nome}`} value={comoPessoa} onChange={(e) => setComoPessoa(e.target.value)} />
            <button type="submit" disabled={!comoPessoa.trim()}>Mandar</button>
            <button type="button" onClick={() => receber("audio")}>Mandar áudio</button>
            <button type="button" onClick={() => receber("foto")}>Mandar foto</button>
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
  const [comResumo, setComResumo] = useState(true);
  const pessoas = estado.pessoas.filter((p) => p.gestora || p.setorIds.includes(setorId));
  return (
    <form className="ca-gaveta" onSubmit={(e) => { e.preventDefault(); agir({ tipo: "passar", id: c.id, setorId, pessoaId: pessoaId || null, recado, comResumo }); fechar(); }}>
      <label>Setor<select id="ca-passar-setor" value={setorId} onChange={(e) => { setSetorId(e.target.value); setPessoaId(""); }}>{estado.setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
      <label>Pessoa<select id="ca-passar-pessoa" value={pessoaId} onChange={(e) => setPessoaId(e.target.value)}><option value="">Quem puder primeiro</option>{pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      <label>Recado<input id="ca-passar-recado" placeholder="O que precisa ser feito" value={recado} onChange={(e) => setRecado(e.target.value)} /></label>
      <label className="ca-check"><input id="ca-passar-resumo" type="checkbox" checked={comResumo} onChange={(e) => setComResumo(e.target.checked)} />Levar o resumo do caso nas notas</label>
      <div className="ca-linha"><button type="submit" className="ca-pri">Passar a conversa</button><button type="button" onClick={fechar}>Cancelar</button></div>
    </form>
  );
}

function Corpo({ m }: { m: Mensagem }) {
  if (m.tipo === "audio") return <><b>{m.texto}</b>{m.transcricao && <p className="ca-transcricao"><small>Transcrição</small>{m.transcricao}</p>}</>;
  if (m.tipo === "texto") return <p>{m.texto}</p>;
  return <p className="ca-arquivo"><span aria-hidden="true">{m.tipo === "foto" ? "Foto" : "PDF"}</span>{m.texto}</p>;
}

function Programar({ estado, c, agora, agir, texto, fechar }: { estado: EstadoCentral; c: Conversa; agora: number; agir: Agir; texto: string; fechar: (limpar: boolean) => void }) {
  const [t, setT] = useState(texto);
  const [data, setData] = useState("");
  const retornos = c.ficha ? [] : teseDa(estado, c)?.retornos ?? [];
  const marcar = (em: number) => { agir({ tipo: "programar", id: c.id, itens: [{ texto: t, em }] }); fechar(true); };
  return (
    <form className="ca-gaveta" aria-label="Programar mensagem" onSubmit={(e) => { e.preventDefault(); const em = new Date(data).getTime(); if (em > agora) marcar(em); }}>
      <label>Mensagem para depois<textarea id="ca-prog-texto" rows={2} value={t} onChange={(e) => setT(e.target.value)} /></label>
      <div className="ca-linha">
        <button type="button" disabled={!t.trim()} onClick={() => marcar(diaAs(agora, 1, 9))}>Amanhã, 9h</button>
        <button type="button" disabled={!t.trim()} onClick={() => marcar(diaAs(agora, 2, 9))}>Em 2 dias</button>
        <input id="ca-prog-data" type="datetime-local" aria-label="Outro dia e hora" min={paraCampo(agora)} value={data} onChange={(e) => setData(e.target.value)} />
        <button type="submit" disabled={!t.trim() || !(new Date(data).getTime() > agora)}>Marcar</button>
      </div>
      <p className="ca-ajuda">Só sai entre {estado.horario.das}h e {estado.horario.ate}h. Se a pessoa responder antes, não sai.</p>
      {retornos.length > 0 && <div className="ca-retornos">
        <p><strong>Retornos de {teseDa(estado, c)!.nome}</strong></p>
        {retornos.map((r) => <p key={r.id}><b>{quando(noHorario(estado, diaAs(agora, r.dias, 9)))}</b> {r.texto}</p>)}
        <button type="button" onClick={() => { agir({ tipo: "programar_retornos", id: c.id }); fechar(false); }}>{retornos.length === 1 ? "Programar este" : `Programar os ${retornos.length}`}</button>
      </div>}
    </form>
  );
}
