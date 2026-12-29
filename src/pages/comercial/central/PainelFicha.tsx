import { useState } from "react";
import { diaAs, nomePessoa, nomeSetor, quando, teseDa } from "@/lib/central/central";
import type { Conversa, EstadoCentral } from "@/lib/central/tipos";
import type { Agir } from "./useCentral";

const paraCampo = (t: number) => { const d = new Date(t); const z = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };

export function PainelFicha({ estado, conversa: c, agora, agir, voltar }: { estado: EstadoCentral; conversa: Conversa; agora: number; agir: Agir; voltar: () => void }) {
  const [oQue, setOQue] = useState("");
  const [data, setData] = useState("");
  const [nota, setNota] = useState("");
  const tese = teseDa(estado, c);
  const feitas = tese?.perguntas.filter((p) => c.respostas[p.id]).length ?? 0;
  const marcar = (em: number) => { agir({ tipo: "proximo", id: c.id, texto: oQue, em }); setOQue(""); setData(""); };
  return (
    <aside className="ca-ficha" aria-label={`Ficha de ${c.nome}`}>
      <header><button type="button" className="ca-voltar" onClick={voltar} aria-label="Voltar para a conversa">‹</button><h2>{c.ficha ? "Cliente" : "Ficha"}</h2></header>
      <div className="ca-ficha-corpo">
        <section>
          <dl>
            <div><dt>Telefone</dt><dd>{c.telefone}</dd></div>
            <div><dt>Veio de</dt><dd>{c.origem}</dd></div>
            <div><dt>Setor</dt><dd>{nomeSetor(estado, c.setorId)}</dd></div>
            <div><dt>Com quem está</dt><dd>{nomePessoa(estado, c.responsavelId)}</dd></div>
          </dl>
        </section>

        {c.ficha ? (
          <section className="ca-processo">
            <h3>Processo</h3>
            <p>{c.ficha.processo ?? "Ainda sem processo ligado."}</p>
            {c.ficha.andamento && <p>{c.ficha.andamento}</p>}
            {c.ficha.proximaData && <p><strong>{c.ficha.proximaData}</strong></p>}
            {c.ficha.falta && <p className="ca-falta">Falta: {c.ficha.falta}</p>}
            <small>Cliente desde {c.ficha.clienteDesde}. No sistema real, isto vem do cadastro.</small>
          </section>
        ) : <button type="button" className="ca-pri" onClick={() => agir({ tipo: "virar_cliente", id: c.id })}>Virar cliente</button>}

        <section>
          <h3><label htmlFor="ca-tese">Tese</label></h3>
          <select id="ca-tese" value={c.teseId ?? ""} onChange={(e) => agir({ tipo: "tese", id: c.id, teseId: e.target.value || null })}>
            <option value="">Assunto a descobrir</option>{estado.teses.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
          {tese && <>
            <p className="ca-conta">{feitas} de {tese.perguntas.length} perguntas respondidas</p>
            {tese.perguntas.map((p) => (
              <label key={p.id} className={`ca-pergunta${c.respostas[p.id] ? " ok" : ""}`}>{p.texto}
                <input id={`ca-r-${p.id}`} placeholder="Ainda não respondeu" value={c.respostas[p.id] ?? ""} onChange={(e) => agir({ tipo: "resposta", id: c.id, perguntaId: p.id, texto: e.target.value })} />
              </label>
            ))}
          </>}
        </section>

        <section>
          <h3>Próximo contato</h3>
          {c.proximo ? <p className="ca-prox"><strong>{quando(c.proximo.em)}</strong> {c.proximo.texto} <button type="button" className="ca-link" onClick={() => agir({ tipo: "sem_proximo", id: c.id })}>Tirar</button></p> : <p>Nenhum marcado.</p>}
          <input id="ca-oque" placeholder="O que fazer, ex.: pedir o laudo" aria-label="O que fazer no próximo contato" value={oQue} onChange={(e) => setOQue(e.target.value)} />
          <div className="ca-linha">
            <button type="button" onClick={() => marcar(diaAs(agora, 1, 9))}>Amanhã, 9h</button>
            <button type="button" onClick={() => marcar(diaAs(agora, 2, 9))}>Em 2 dias</button>
            <button type="button" onClick={() => marcar(diaAs(agora, 7, 9))}>Em 1 semana</button>
          </div>
          <form className="ca-linha" onSubmit={(e) => { e.preventDefault(); const t = new Date(data).getTime(); if (t) marcar(t); }}>
            <input id="ca-data" type="datetime-local" aria-label="Outra data e hora" min={paraCampo(agora)} value={data} onChange={(e) => setData(e.target.value)} />
            <button type="submit" disabled={!data}>Marcar</button>
          </form>
        </section>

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
          <form className="ca-linha" onSubmit={(e) => { e.preventDefault(); agir({ tipo: "nota", id: c.id, texto: nota }); setNota(""); }}>
            <input id="ca-nota" placeholder="A pessoa não vê" aria-label="Nova nota" value={nota} onChange={(e) => setNota(e.target.value)} />
            <button type="submit" disabled={!nota.trim()}>Guardar</button>
          </form>
          {c.notas.map((n) => <p key={n.id} className="ca-nota">{n.texto}<small>{n.autor}, {quando(n.em)}</small></p>)}
        </section>
      </div>
    </aside>
  );
}
