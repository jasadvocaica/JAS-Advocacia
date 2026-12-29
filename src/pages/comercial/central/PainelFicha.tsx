import { useState } from "react";
import { CalendarClock, ChevronLeft } from "lucide-react";
import { ativas, diaAs, diaHora, moeda, nomePessoa, nomeSetor, quando, teseDa } from "@/lib/central/central";
import type { Conversa, EstadoCentral, Temperatura } from "@/lib/central/tipos";
import { perguntasQueValem } from "@/lib/central/robo";
import type { Agir } from "./useCentral";
import { paraCampo } from "./datas";
import { Avatar } from "./partes";


export function PainelFicha({ estado, conversa: c, agora, agir, voltar }: { estado: EstadoCentral; conversa: Conversa; agora: number; agir: Agir; voltar: () => void }) {
  const [oQue, setOQue] = useState("");
  const [data, setData] = useState("");
  const [nota, setNota] = useState("");
  const tese = teseDa(estado, c);
  const perguntas = tese ? perguntasQueValem(tese, c) : [];
  const feitas = perguntas.filter((p) => c.respostas[p.id]).length;
  const marcar = (em: number) => { agir({ tipo: "proximo", id: c.id, texto: oQue, em }); setOQue(""); setData(""); };
  return (
    <aside className="ca-ficha" aria-label={`Ficha de ${c.nome}`}>
      <header className="ca-topo ca-voltar"><button type="button" className="ca-ib" onClick={voltar} aria-label="Voltar para a conversa"><ChevronLeft size={26} aria-hidden="true" /></button><h2>Ficha</h2></header>
      <div className="ca-ficha-corpo">
        <section>
          <div className="ca-pessoa-topo"><Avatar nome={c.nome} /><div><strong>{c.nome}</strong><small>{c.telefone}</small></div></div>
          <dl>
            <div><dt>Veio de</dt><dd>{c.origem}</dd></div>
            <div><dt>Setor</dt><dd>{nomeSetor(estado, c.setorId)}</dd></div>
            <div><dt>Com quem está</dt><dd>{nomePessoa(estado, c.responsavelId)}</dd></div>
          </dl>
        </section>

        {c.ficha ? (
          <section className="ca-processo">
            {c.ficha.contrato && <>
              <h3>Contrato</h3>
              <p>{c.ficha.contrato.valor ? `${moeda(c.ficha.contrato.valor)}${c.ficha.contrato.forma ? `, ${c.ficha.contrato.forma}` : ""}` : "Sem valor registrado"}</p>
              <label className="ca-check"><input id="ca-assinado" type="checkbox" checked={c.ficha.contrato.assinado} onChange={() => agir({ tipo: "contrato_assinado", id: c.id })} />Contrato assinado</label>
            </>}
            <h3>Caso{c.ficha.caso ? `: ${c.ficha.caso}` : ""}</h3>
            <p>{c.ficha.processo ?? "Ainda sem processo ligado."}</p>
            {c.ficha.andamento && <p>{c.ficha.andamento}</p>}
            {c.ficha.proximaData && <p><strong>{c.ficha.proximaData}</strong></p>}
            {c.ficha.falta && <p className="ca-falta">Falta: {c.ficha.falta}</p>}
            <small>Cliente desde {c.ficha.clienteDesde}</small>
          </section>
        ) : null}

        <section>
          <h3><label htmlFor="ca-tese">Tese</label>{tese && <span>{feitas} de {perguntas.length} perguntas</span>}</h3>
          <select id="ca-tese" value={c.teseId ?? ""} onChange={(e) => agir({ tipo: "tese", id: c.id, teseId: e.target.value || null })}>
            <option value="">Assunto a descobrir</option>{estado.teses.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
          {tese && <>
            {perguntas.map((p) => (
              <label key={p.id} className={`ca-pergunta${c.respostas[p.id] ? " ok" : ""}`}>{p.texto}
                <input id={`ca-r-${p.id}`} placeholder="Ainda não respondeu" value={c.respostas[p.id] ?? ""} onChange={(e) => agir({ tipo: "resposta", id: c.id, perguntaId: p.id, texto: e.target.value })} />
              </label>
            ))}
          </>}
        </section>

        {tese && tese.documentos.length > 0 && (
          <section>
            <h3>Documentos<span>{tese.documentos.filter((d) => c.documentosOk.includes(d.id)).length} de {tese.documentos.length}</span></h3>
            {tese.documentos.map((d) => <label key={d.id} className="ca-check"><input id={`ca-doc-${d.id}`} type="checkbox" checked={c.documentosOk.includes(d.id)} onChange={() => agir({ tipo: "documento", id: c.id, documentoId: d.id })} />{d.texto}</label>)}
          </section>
        )}

        {!c.ficha && <Proposta estado={estado} c={c} agir={agir} />}

        <section>
          <h3>Próximo contato</h3>
          {c.proximo ? <p className="ca-prox"><CalendarClock size={19} aria-hidden="true" /><span><strong>{diaHora(c.proximo.em, agora)}</strong><small>{c.proximo.texto}</small></span><button type="button" className="ca-link" onClick={() => agir({ tipo: "sem_proximo", id: c.id })}>Tirar</button></p> : <p>{ativas(c).length ? `Mensagem programada: ${diaHora(ativas(c)[0].em, agora).toLowerCase()}.` : "Nenhum marcado."}</p>}
          <input id="ca-oque" placeholder="O que fazer, ex.: pedir o laudo" aria-label="O que fazer no próximo contato" value={oQue} onChange={(e) => setOQue(e.target.value)} />
          <div className="ca-linha">
            <button type="button" onClick={() => marcar(diaAs(agora, 1, 9))}>Amanhã, 9h</button>
            <button type="button" onClick={() => marcar(diaAs(agora, 2, 9))}>Em 2 dias</button>
            <button type="button" onClick={() => marcar(diaAs(agora, 7, 9))}>Em 1 semana</button>
          </div>
          <form className="ca-linha ca-junto" onSubmit={(e) => { e.preventDefault(); const t = new Date(data).getTime(); if (t) marcar(t); }}>
            <input id="ca-data" type="datetime-local" aria-label="Outra data e hora" min={paraCampo(agora)} value={data} onChange={(e) => setData(e.target.value)} />
            <button type="submit" disabled={!data}>Marcar</button>
          </form>
        </section>

        {!c.ficha && <section>
          <h3>Interesse</h3>
          <div className="ca-linha" role="group" aria-label="Interesse">{(["quente", "morno", "frio"] as Temperatura[]).map((t) => <button key={t} type="button" className="ca-etq" aria-pressed={c.temperatura === t} onClick={() => agir({ tipo: "temperatura", id: c.id, valor: c.temperatura === t ? null : t })}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
        </section>}

        <section>
          <h3><label htmlFor="ca-etapa">Etapa do funil</label></h3>
          <select id="ca-etapa" value={c.etapaId} onChange={(e) => agir({ tipo: "etapa", id: c.id, etapaId: e.target.value })}>{estado.etapas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
        </section>

        <section>
          <h3>Etiquetas</h3>
          <div className="ca-linha">{estado.etiquetas.map((t) => <button key={t.id} type="button" className="ca-etq" aria-pressed={c.etiquetaIds.includes(t.id)} onClick={() => agir({ tipo: "etiqueta", id: c.id, etiquetaId: t.id })}>{t.nome}</button>)}</div>
        </section>

        <section>
          <h3>Notas da equipe</h3>
          <form className="ca-linha ca-junto" onSubmit={(e) => { e.preventDefault(); agir({ tipo: "nota", id: c.id, texto: nota }); setNota(""); }}>
            <input id="ca-nota" placeholder="A pessoa não vê" aria-label="Nova nota" value={nota} onChange={(e) => setNota(e.target.value)} />
            <button type="submit" disabled={!nota.trim()}>Guardar</button>
          </form>
          {c.notas.map((n) => <p key={n.id} className="ca-nota">{n.texto}<small>{n.autor}, {quando(n.em)}</small></p>)}
        </section>
      </div>
    </aside>
  );
}

function Proposta({ estado, c, agir }: { estado: EstadoCentral; c: Conversa; agir: Agir }) {
  const [valor, setValor] = useState(c.proposta ? String(c.proposta.valor).replace(".", ",") : "");
  const [forma, setForma] = useState(c.proposta?.forma ?? "");
  const [passo, setPasso] = useState<"" | "mudar" | "fechar" | "nao">("");
  const numero = Number(valor.replace(/\./g, "").replace(",", "."));
  if (passo === "fechar") return (
    <section className="ca-processo">
      <h3>Fechou?</h3>
      <p>O cliente, o contrato e o caso saem com estes dados:</p>
      <p><strong>{c.nome}</strong>, {c.telefone}</p>
      <p>{teseDa(estado, c)?.nome ?? "Assunto a definir"}{c.proposta ? `, ${moeda(c.proposta.valor)}${c.proposta.forma ? `, ${c.proposta.forma}` : ""}` : ", sem valor registrado"}</p>
      <div className="ca-linha"><button type="button" className="ca-pri" onClick={() => agir({ tipo: "virar_cliente", id: c.id })}>Virar cliente</button><button type="button" onClick={() => setPasso("")}>Voltar</button></div>
    </section>
  );
  if (passo === "nao") return (
    <section>
      <h3>Por que não seguiu?</h3>
      <div className="ca-linha">{estado.motivos.map((m) => <button key={m.id} type="button" onClick={() => { agir({ tipo: "encerrar", id: c.id, motivo: m.nome }); setPasso(""); }}>{m.nome}</button>)}<button type="button" onClick={() => setPasso("")}>Voltar</button></div>
    </section>
  );
  return (
    <section>
      <h3>Proposta</h3>
      {c.proposta && passo !== "mudar" ? <>
        <p><strong>{moeda(c.proposta.valor)}</strong>{c.proposta.forma ? `, ${c.proposta.forma}` : ""}</p>
        <p className="ca-conta">{c.proposta.situacao === "recusada" ? "Não aceitou" : `Registrada em ${quando(c.proposta.em)}`}</p>
        <div className="ca-linha"><button type="button" className="ca-pri" onClick={() => setPasso("fechar")}>Aceitou</button><button type="button" onClick={() => setPasso("nao")}>Não quis</button><button type="button" onClick={() => setPasso("mudar")}>Mudar</button></div>
      </> : (
        <form className="ca-proposta" onSubmit={(e) => { e.preventDefault(); if (numero > 0) { agir({ tipo: "proposta", id: c.id, valor: numero, forma }); setPasso(""); } }}>
          <input id="ca-valor" inputMode="decimal" placeholder="Valor em R$" aria-label="Valor da proposta" value={valor} onChange={(e) => setValor(e.target.value)} />
          <input id="ca-forma" placeholder="Forma, ex.: em 3 parcelas" aria-label="Forma de pagamento" value={forma} onChange={(e) => setForma(e.target.value)} />
          <div className="ca-linha"><button type="submit" disabled={!(numero > 0)}>Registrar proposta</button><button type="button" onClick={() => setPasso("fechar")}>Já fechou</button></div>
        </form>
      )}
    </section>
  );
}
