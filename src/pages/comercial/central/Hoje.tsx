import { linhaDeTempo, moeda, quando, situacao, teseDa, tempoCurto } from "@/lib/central/central";
import { hoje, type GrupoHoje } from "@/lib/central/painel";
import type { Conversa, EstadoCentral } from "@/lib/central/tipos";
import { TITULO } from "./titulos";

const NOME: Record<GrupoHoje, string> = {
  para_mim: "Passaram para você", sem_retorno: TITULO.sem_retorno, responder: TITULO.responder,
  chamar: TITULO.chamar, sem_proximo: TITULO.sem_proximo, propostas: "Propostas sem resposta",
};

/** O começo do dia: quem precisa de alguém agora, na ordem certa. */
export function Hoje({ estado, agora, abrir }: { estado: EstadoCentral; agora: number; abrir: (id: string) => void }) {
  const h = hoje(estado, agora);
  const porque = (g: GrupoHoje, c: Conversa) => {
    if (g === "propostas") return `${moeda(c.proposta!.valor)}, enviada há ${tempoCurto(agora - c.proposta!.em)}`;
    if (g === "para_mim") return c.passagem!.recado || "Sem recado";
    if (g === "chamar") return c.proximo!.texto;
    return c.ficha ? "Cliente" : teseDa(estado, c)?.nome ?? "Assunto a descobrir";
  };
  return (
    <div className="ca-hoje">
      <section className="ca-comeco">
        {h.primeira ? <>
          <p className="ca-frase">{h.total === 1 ? "1 pessoa precisa" : `${h.total} pessoas precisam`} do escritório hoje.</p>
          <button type="button" className="ca-pri" onClick={() => abrir(h.primeira!.id)}>Começar por {h.primeira.nome}</button>
        </> : <p className="ca-frase">Tudo em dia. Ninguém espera o escritório agora.</p>}
        <dl className="ca-numeros">
          <div><dt>Leads novos hoje</dt><dd>{h.novos}</dd></div>
          <div><dt>Propostas em aberto</dt><dd>{h.propostas.quantas}{h.propostas.valor > 0 && <small>{moeda(h.propostas.valor)}</small>}</dd></div>
        </dl>
      </section>
      <div className="ca-fila">
        {h.grupos.map((g) => (
          <section key={g.id} className={`ca-grupo ${g.id}`}>
            <h2>{NOME[g.id]} <span>{g.conversas.length}</span></h2>
            {g.conversas.map((c) => (
              <button key={c.id} type="button" className="ca-item" onClick={() => abrir(c.id)}>
                <span className="ca-item-topo"><strong>{c.nome}</strong><em>{g.id === "propostas" ? "" : linhaDeTempo(estado, c, situacao(estado, c, agora), agora)}</em></span>
                <span className="ca-item-porque">{porque(g.id, c)}</span>
              </button>
            ))}
          </section>
        ))}
        {h.programadas.length > 0 && (
          <section className="ca-grupo programadas">
            <h2>Mensagens programadas <span>{h.programadas.length}</span></h2>
            {h.programadas.slice(0, 5).map(({ conversa: c, programada: p, depois }) => (
              <button key={p.id} type="button" className="ca-item" onClick={() => abrir(c.id)}>
                <span className="ca-item-topo"><strong>{c.nome}</strong><em>Sai {quando(p.em)}</em></span>
                <span className="ca-item-porque">{p.texto}{depois > 0 ? ` Mais ${depois} depois.` : ""}</span>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
