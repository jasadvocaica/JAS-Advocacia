import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRightLeft, Bot, ChevronLeft, ClipboardList, Clock, Ellipsis, FileText, Image, MessageSquareReply, Mic, Plus, Search, SendHorizontal, Sparkles, UserRound, X, Zap, type LucideIcon } from "lucide-react";
import { ativas, dia, diaAs, diaHora, dividir, documentosQueFaltam, estadoCurto, eu, nomePessoa, nomeSetor, noHorario, resumo, semAcento, setorAtual, teseDa } from "@/lib/central/central";
import type { Conversa, EstadoCentral, Mensagem } from "@/lib/central/tipos";
import type { Agir } from "./useCentral";
import { paraCampo } from "./datas";
import { Avatar, Estado } from "./partes";

type Painel = "" | "juntar" | "prontas" | "programar" | "passar" | "mais" | "encerrar" | "resumo" | "simular";
const soHora = (t: number) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function PainelConversa({ estado, conversa: c, agora, agir, voltar, verFicha }: {
  estado: EstadoCentral; conversa: Conversa; agora: number; agir: Agir; voltar: () => void; verFicha: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [comoPessoa, setComoPessoa] = useState("");
  const [painel, setPainel] = useState<Painel>("");
  const [editando, setEditando] = useState<string | null>(null);
  const [busca, setBusca] = useState<string | null>(null);
  const rolagem = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const posso = eu(estado).responde;
  const paradas = c.programadas.filter((p) => p.parada);
  const vaoSair = ativas(c);
  const partes = dividir(texto).length;
  const faltam = documentosQueFaltam(estado, c);
  const nome = c.nome.split(" ")[0];
  const b = semAcento((busca ?? "").trim());
  const mensagens = b ? c.mensagens.filter((m) => semAcento(`${m.texto} ${m.transcricao ?? ""}`).includes(b)) : c.mensagens;

  useEffect(() => { setEditando(null); }, [c.rascunho]);
  useEffect(() => { const el = rolagem.current; if (el) el.scrollTop = el.scrollHeight; }, [c.mensagens.length, c.rascunho, painel]);
  useEffect(() => { if (c.naoLidas) agir({ tipo: "lida", id: c.id }); }, [c.naoLidas, c.id, agir]);

  const alternar = (p: Painel) => setPainel(painel === p ? "" : p);
  const fechar = () => setPainel("");
  const inserir = (t: string) => { setTexto(texto ? `${texto}\n\n${t}` : t); fechar(); campo.current?.focus(); };
  const enviar = () => { if (!texto.trim()) return; agir({ tipo: "enviar", id: c.id, texto }); setTexto(""); fechar(); };
  const receber = (o: "texto" | "audio" | "foto") => {
    const t = comoPessoa.trim();
    if (o === "texto" && !t) return;
    if (o === "foto") agir({ tipo: "receber", id: c.id, texto: t || "Foto do documento.jpg", formato: "foto" });
    else agir({ tipo: "receber", id: c.id, texto: t, audio: o === "audio" });
    setComoPessoa("");
  };
  const opcao = (Icone: LucideIcon, rotulo: string, f: () => void) => <button type="button" className="ca-op" onClick={f}><Icone size={20} strokeWidth={1.8} aria-hidden="true" />{rotulo}</button>;

  return (
    <section className="ca-conversa" aria-label={`Conversa com ${c.nome}`}>
      <header className="ca-topo">
        <button type="button" className="ca-ib ca-voltar" onClick={voltar} aria-label="Voltar para a lista"><ChevronLeft size={26} aria-hidden="true" /></button>
        <Avatar nome={c.nome} />
        <div className="ca-topo-t"><h2>{c.nome}</h2><Estado estado={estado} c={c} agora={agora} resto={nomeSetor(estado, setorAtual(c))} /></div>
        <button type="button" className="ca-ib ca-largo" onClick={() => setBusca(busca === null ? "" : null)} aria-label="Procurar na conversa"><Search size={20} aria-hidden="true" /></button>
        <button type="button" className="ca-passar ca-largo" aria-expanded={painel === "passar"} onClick={() => alternar("passar")}><ArrowRightLeft size={17} aria-hidden="true" />Passar</button>
        <button type="button" className="ca-ib ca-verficha" onClick={verFicha} aria-label="Ficha"><UserRound size={22} aria-hidden="true" /></button>
        <button type="button" className="ca-ib" aria-expanded={painel === "mais"} onClick={() => alternar("mais")} aria-label="Mais opções"><Ellipsis size={22} aria-hidden="true" /></button>
      </header>

      {c.passagem && <Faixa texto={`${nomePessoa(estado, c.passagem.dePessoaId)} passou para ${nomeSetor(estado, c.passagem.paraSetorId)}${c.passagem.paraPessoaId ? `, para ${nomePessoa(estado, c.passagem.paraPessoaId)}` : ""}. Ninguém assumiu ainda.`}>
        {posso && <button type="button" onClick={() => agir({ tipo: "assumir", id: c.id })}>Assumir</button>}</Faixa>}
      {c.encerrada && <Faixa texto={`Encerrada: ${c.encerrada.motivo}.`}><button type="button" onClick={() => agir({ tipo: "reabrir", id: c.id })}>Reabrir</button></Faixa>}
      {paradas.length > 0 && !c.encerrada && <Faixa texto={`A pessoa respondeu. ${paradas.length === 1 ? "1 mensagem programada ficou parada" : `${paradas.length} mensagens programadas ficaram paradas`}.`}>
        <button type="button" className="ca-link" onClick={() => agir({ tipo: "cancelar_programada", id: c.id, programadaId: null })}>Apagar</button>
        <button type="button" onClick={() => agir({ tipo: "retomar_programadas", id: c.id })}>Programar de novo</button></Faixa>}
      {busca !== null && (
        <div className="ca-busca ca-procurar">
          <label><Search size={18} aria-hidden="true" /><input id="ca-busca-conversa" type="search" autoFocus placeholder="Procurar nesta conversa" aria-label="Procurar nesta conversa" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
          <button type="button" className="ca-ib" aria-label="Fechar busca" onClick={() => setBusca(null)}><X size={20} aria-hidden="true" /></button>
        </div>
      )}

      <div className="ca-msgs" ref={rolagem} aria-live="polite">
        <div className="ca-empurra" />
        {b && <p className="ca-aviso">{mensagens.length === 0 ? "Nada encontrado nesta conversa." : mensagens.length === 1 ? "1 mensagem encontrada" : `${mensagens.length} mensagens encontradas`}</p>}
        {mensagens.map((m, i) => {
          const d = dia(m.em, agora);
          return <div key={m.id} className="ca-m">
            {(i === 0 || dia(mensagens[i - 1].em, agora) !== d) && <p className="ca-dia">{d}</p>}
            {m.de === "aviso" ? <p className="ca-aviso">{m.texto}</p> : (
              <div className={`ca-msg ${m.de}`}>
                <Corpo m={m} />
                {m.de === "pessoa" && (m.tipo === "foto" || m.tipo === "documento") && faltam.length > 0 && (
                  <select aria-label={`Guardar ${m.texto} como`} value="" onChange={(e) => e.target.value && agir({ tipo: "documento", id: c.id, documentoId: e.target.value })}>
                    <option value="">Guardar como…</option>{faltam.map((x) => <option key={x.id} value={x.id}>{x.texto}</option>)}
                  </select>
                )}
                <small>{m.autor && m.autor !== eu(estado).nome ? `${m.autor}, ` : ""}{soHora(m.em)}</small>
              </div>
            )}
          </div>;
        })}
        {!b && !c.encerrada && c.roboParado && estadoCurto(estado, c, agora).tom !== "calmo" && <p className="ca-aviso">O robô parou aqui: {c.roboParado}.</p>}
        {!b && vaoSair.map((p) => (
          <div key={p.id} className="ca-msg escritorio ca-futura">
            <p>{p.texto}</p><small>Sai {diaHora(p.em, agora).toLowerCase()}, se a pessoa não responder antes</small>
            <button type="button" className="ca-link" onClick={() => agir({ tipo: "cancelar_programada", id: c.id, programadaId: p.id })}>Cancelar envio</button>
          </div>
        ))}
      </div>

      {painel === "" && !b && posso && !c.encerrada && c.rascunho && (
        <section className="ca-sugestao" aria-label="Sugestão do robô">
          <h3><Sparkles size={16} aria-hidden="true" />Sugestão do robô</h3>
          {editando === null ? <p>{c.rascunho.texto}</p> : <textarea id="ca-rascunho" rows={3} autoFocus aria-label="Editar a sugestão" value={editando} onChange={(e) => setEditando(e.target.value)} />}
          <div className="ca-linha">
            <button type="button" className="ca-pri" aria-label="Enviar sugestão" disabled={editando !== null && !editando.trim()} onClick={() => agir({ tipo: "aprovar_rascunho", id: c.id, texto: editando ?? c.rascunho!.texto })}>Enviar</button>
            {editando === null && <button type="button" onClick={() => setEditando(c.rascunho!.texto)}>Editar</button>}
            <button type="button" className="ca-descartar" onClick={() => agir({ tipo: "descartar_rascunho", id: c.id })}>Descartar</button>
          </div>
        </section>
      )}

      {painel === "juntar" && <Gaveta titulo="Juntar à conversa" fechar={fechar}>
        {opcao(Zap, "Respostas prontas", () => setPainel("prontas"))}
        {opcao(Clock, "Programar mensagem", () => setPainel("programar"))}
        {faltam.length > 0 && opcao(ClipboardList, "Pedir documentos que faltam", () => inserir(`Para seguir, preciso destes documentos: ${faltam.map((d) => d.texto.toLowerCase()).join(", ")}. Pode mandar foto por aqui.`))}
        {estado.arquivos.length > 0 && <h4>Arquivos do escritório</h4>}
        {estado.arquivos.map((x) => <div key={x.id}>{opcao(FileText, x.nome, () => { agir({ tipo: "enviar_arquivo", id: c.id, nome: x.nome }); fechar(); })}</div>)}
      </Gaveta>}
      {painel === "prontas" && <Gaveta titulo="Respostas prontas" fechar={fechar}>
        {estado.prontas.length === 0 && <p>Crie as suas em Ajustes.</p>}
        {estado.prontas.map((r) => <button key={r.id} type="button" className="ca-pronta-op" onClick={() => inserir(r.texto)}><strong>{r.titulo}</strong><span>{r.texto}</span></button>)}
      </Gaveta>}
      {painel === "mais" && <Gaveta titulo="Mais opções" fechar={fechar}>
        {opcao(ArrowRightLeft, "Passar a conversa", () => setPainel("passar"))}
        {opcao(Search, "Procurar na conversa", () => { setBusca(""); fechar(); })}
        {opcao(ClipboardList, "Resumo do caso", () => setPainel("resumo"))}
        {!c.ficha && opcao(Bot, c.roboParado ? "Ligar o robô de novo" : "Desligar o robô aqui", () => { agir({ tipo: "robo", id: c.id, ligar: !!c.roboParado }); fechar(); })}
        {opcao(MessageSquareReply, `Simular resposta de ${nome}`, () => setPainel("simular"))}
        {posso && !c.encerrada && opcao(X, "Encerrar a conversa", () => setPainel("encerrar"))}
      </Gaveta>}
      {painel === "resumo" && <Gaveta titulo="Resumo do caso" fechar={fechar}>
        <p className="ca-resumo">{resumo(estado, c)}</p>
        <div className="ca-linha"><button type="button" onClick={() => { agir({ tipo: "nota", id: c.id, texto: resumo(estado, c) }); fechar(); }}>Guardar nas notas</button></div>
      </Gaveta>}
      {painel === "encerrar" && <Gaveta titulo="Por que encerrar?" fechar={fechar}>
        {["Assunto resolvido", ...(c.ficha ? [] : estado.motivos.map((m) => m.nome))].map((m) => <button key={m} type="button" className="ca-op" onClick={() => { agir({ tipo: "encerrar", id: c.id, motivo: m }); fechar(); }}>{m}</button>)}
      </Gaveta>}
      {painel === "passar" && <Gaveta titulo="Passar a conversa" fechar={fechar}><Passar estado={estado} c={c} agir={agir} fechar={fechar} /></Gaveta>}
      {painel === "programar" && <Gaveta titulo="Programar mensagem" fechar={fechar}><Programar estado={estado} c={c} agora={agora} agir={agir} texto={texto} fechar={(limpar) => { fechar(); if (limpar) setTexto(""); }} /></Gaveta>}
      {painel === "simular" && <Gaveta titulo={`Simular resposta de ${nome}`} fechar={fechar}>
        <form onSubmit={(e) => { e.preventDefault(); receber("texto"); }}>
          <input id="ca-como-pessoa" placeholder="O que a pessoa responderia?" aria-label={`Escrever como ${c.nome}`} value={comoPessoa} onChange={(e) => setComoPessoa(e.target.value)} />
          <div className="ca-linha"><button type="submit" className="ca-pri" disabled={!comoPessoa.trim()}>Mandar texto</button><button type="button" onClick={() => receber("audio")}>Mandar áudio</button><button type="button" onClick={() => receber("foto")}>Mandar foto</button></div>
        </form>
      </Gaveta>}

      <footer className="ca-compor">
        {posso ? <form onSubmit={(e) => { e.preventDefault(); enviar(); }}>
          <button type="button" className="ca-ib" aria-label="Juntar" aria-expanded={painel === "juntar"} onClick={() => alternar("juntar")}><Plus size={22} aria-hidden="true" /></button>
          <textarea id="ca-texto" ref={campo} rows={Math.min(5, texto.split("\n").length)} placeholder="Escreva uma mensagem" aria-label="Escreva uma mensagem" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button type="submit" className="ca-enviar" aria-label="Enviar mensagem" disabled={!texto.trim()}><SendHorizontal size={20} aria-hidden="true" /></button>
        </form> : <p className="ca-ajuda">{eu(estado).nome} acompanha, mas não responde.</p>}
        {partes > 1 && <p className="ca-ajuda">Vai em {partes} mensagens curtas.</p>}
        {painel === "" && <button type="button" className="ca-sim" onClick={() => setPainel("simular")}>Teste: responder como {nome}</button>}
      </footer>
    </section>
  );
}

const Faixa = ({ texto, children }: { texto: string; children: ReactNode }) => <div className="ca-faixa"><p>{texto}</p><div className="ca-linha">{children}</div></div>;

const Gaveta = ({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) => (
  <section className="ca-gaveta" aria-label={titulo}>
    <header><h3>{titulo}</h3><button type="button" className="ca-ib" aria-label="Fechar" onClick={fechar}><X size={20} aria-hidden="true" /></button></header>
    {children}
  </section>
);

/** Desenho do áudio. No teste não há som, só a transcrição. */
const ONDA = Array.from({ length: 34 }, (_, i) => Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 18 + 4);

function Corpo({ m }: { m: Mensagem }) {
  if (m.tipo === "audio") return <>
    <div className="ca-audio"><span><Mic size={17} aria-hidden="true" /></span>
      <svg width="150" height="22" aria-hidden="true">{ONDA.map((h, i) => <rect key={i} x={i * 4.4} y={11 - h / 2} width="2.2" height={h} rx="1" />)}</svg></div>
    <p className="ca-dur">{m.texto}</p>{m.transcricao && <p className="ca-transcricao">{m.transcricao}</p>}</>;
  if (m.tipo === "texto") return <p>{m.texto}</p>;
  return <p className="ca-arquivo"><span>{m.tipo === "foto" ? <Image size={20} aria-hidden="true" /> : <FileText size={20} aria-hidden="true" />}</span>{m.texto}</p>;
}

function Passar({ estado, c, agir, fechar }: { estado: EstadoCentral; c: Conversa; agir: Agir; fechar: () => void }) {
  const [setorId, setSetorId] = useState(setorAtual(c));
  const [pessoaId, setPessoaId] = useState("");
  const [recado, setRecado] = useState("");
  const [comResumo, setComResumo] = useState(true);
  const pessoas = estado.pessoas.filter((p) => p.gestora || p.setorIds.includes(setorId));
  return (
    <form onSubmit={(e) => { e.preventDefault(); agir({ tipo: "passar", id: c.id, setorId, pessoaId: pessoaId || null, recado, comResumo }); fechar(); }}>
      <label className="ca-campo">Setor<select id="ca-passar-setor" value={setorId} onChange={(e) => { setSetorId(e.target.value); setPessoaId(""); }}>{estado.setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
      <label className="ca-campo">Pessoa<select id="ca-passar-pessoa" value={pessoaId} onChange={(e) => setPessoaId(e.target.value)}><option value="">Quem puder primeiro</option>{pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      <label className="ca-campo">Recado<input id="ca-passar-recado" placeholder="O que precisa ser feito" value={recado} onChange={(e) => setRecado(e.target.value)} /></label>
      <label className="ca-check"><input id="ca-passar-resumo" type="checkbox" checked={comResumo} onChange={(e) => setComResumo(e.target.checked)} />Levar o resumo do caso nas notas</label>
      <button type="submit" className="ca-pri">Passar agora</button>
    </form>
  );
}

function Programar({ estado, c, agora, agir, texto, fechar }: { estado: EstadoCentral; c: Conversa; agora: number; agir: Agir; texto: string; fechar: (limpar: boolean) => void }) {
  const [t, setT] = useState(texto);
  const [data, setData] = useState("");
  const retornos = c.ficha ? [] : teseDa(estado, c)?.retornos ?? [];
  const marcar = (em: number) => { agir({ tipo: "programar", id: c.id, itens: [{ texto: t, em }] }); fechar(true); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); const em = new Date(data).getTime(); if (em > agora) marcar(em); }}>
      <label className="ca-campo">Mensagem<textarea id="ca-prog-texto" rows={2} value={t} onChange={(e) => setT(e.target.value)} /></label>
      <div className="ca-linha">
        <button type="button" disabled={!t.trim()} onClick={() => marcar(diaAs(agora, 1, 9))}>Amanhã, 9h</button>
        <button type="button" disabled={!t.trim()} onClick={() => marcar(diaAs(agora, 2, 9))}>Em 2 dias</button>
      </div>
      <div className="ca-linha ca-junto">
        <input id="ca-prog-data" type="datetime-local" aria-label="Outro dia e hora" min={paraCampo(agora)} value={data} onChange={(e) => setData(e.target.value)} />
        <button type="submit" disabled={!t.trim() || !(new Date(data).getTime() > agora)}>Marcar</button>
      </div>
      <p className="ca-ajuda">Sai das {estado.horario.das}h às {estado.horario.ate}h, se a pessoa não responder antes.</p>
      {retornos.length > 0 && <div className="ca-retornos">
        <h4>Retornos de {teseDa(estado, c)!.nome}</h4>
        {retornos.map((r) => <p key={r.id}><b>{diaHora(noHorario(estado, diaAs(agora, r.dias, 9)), agora)}</b>{r.texto}</p>)}
        <button type="button" onClick={() => { agir({ tipo: "programar_retornos", id: c.id }); fechar(false); }}>{retornos.length === 1 ? "Programar este" : `Programar os ${retornos.length}`}</button>
      </div>}
    </form>
  );
}
