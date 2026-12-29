import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { dia, diaHora, eu, moeda, teseDa, tempoCurto, ultimaDeGente } from "@/lib/central/central";
import { hoje, resultados, type GrupoHoje } from "@/lib/central/painel";
import type { Conversa, EstadoCentral } from "@/lib/central/tipos";
import { Avatar, Cabecalho, Estado } from "./partes";

const horaDoDia = (t: number) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** O começo do dia: quem precisa de alguém agora, na ordem certa. */
export function Hoje({ estado, agora, abrir, teste }: { estado: EstadoCentral; agora: number; abrir: (id: string) => void; teste: ReactNode }) {
  const h = hoje(estado, agora);
  const hora = new Date(agora).getHours();
  const data = new Date(agora).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const porque = (g: GrupoHoje, c: Conversa) => {
    const assunto = c.ficha ? "Cliente" : teseDa(estado, c)?.nome ?? "Assunto a descobrir";
    if (g === "propostas") return `Proposta de ${moeda(c.proposta!.valor)}, enviada há ${tempoCurto(agora - c.proposta!.em)}`;
    if (g === "para_mim") return `Passaram para você: ${c.passagem!.recado || assunto}`;
    if (g === "chamar") return c.proximo!.texto;
    const u = ultimaDeGente(c);
    return u?.de === "pessoa" ? `${assunto}: ${u.texto}` : assunto;
  };
  const fila = h.grupos.flatMap((g) => g.conversas.map((c) => ({ g: g.id, c })));
  return (
    <div className="ca-tela">
      <Cabecalho titulo={`${hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite"}, ${eu(estado).nome.split(" ")[0]}`}
        sub={`${data[0].toUpperCase()}${data.slice(1)}. ${h.total === 0 ? "Tudo em dia." : h.total === 1 ? "1 pessoa espera o escritório." : `${h.total} pessoas esperam o escritório.`}`}>
        {teste}
        {h.primeira && <button type="button" className="ca-pri ca-atender" onClick={() => abrir(h.primeira!.id)}>Atender {h.primeira.nome}</button>}
      </Cabecalho>
      <dl className="ca-numeros">
        <div><dt>Sem retorno</dt><dd>{h.grupos.find((g) => g.id === "sem_retorno")?.conversas.length ?? 0}</dd></div>
        <div><dt>Leads novos hoje</dt><dd>{h.novos}</dd></div>
        <div><dt>Propostas em aberto</dt><dd>{h.propostas.quantas ? moeda(h.propostas.valor) : "Nenhuma"}</dd></div>
        {eu(estado).gestora && <div><dt>Fechados em 30 dias</dt><dd>{resultados(estado, agora, 30).fechados}</dd></div>}
      </dl>
      <div className="ca-duas">
        <section aria-label="Precisam de você">
          <h2>Precisam de você</h2>
          {fila.length === 0 && <p className="ca-nada">Ninguém espera o escritório agora.</p>}
          {fila.map(({ g, c }) => (
            <button key={c.id} type="button" className="ca-quem" onClick={() => abrir(c.id)}>
              <Avatar nome={c.nome} />
              <span className="ca-quem-t"><strong>{c.nome}</strong><span>{porque(g, c)}</span></span>
              <Estado estado={estado} c={c} agora={agora} />
              <ChevronRight size={18} className="ca-seta" aria-hidden="true" />
            </button>
          ))}
        </section>
        <div>
          <section aria-label="Próximos contatos">
            <h2>Próximos contatos</h2>
            {h.proximos.length === 0 && <p className="ca-nada">Nenhum marcado.</p>}
            {h.proximos.slice(0, 4).map((c) => (
              <button key={c.id} type="button" className="ca-agenda" onClick={() => abrir(c.id)}>
                <strong>{dia(c.proximo!.em, agora)}</strong>
                <span>{c.nome}, {horaDoDia(c.proximo!.em)}<small>{c.proximo!.texto}</small></span>
              </button>
            ))}
          </section>
          {h.programadas.length > 0 && (
            <section aria-label="Mensagens que vão sair">
              <h2>Mensagens que vão sair</h2>
              {h.programadas.slice(0, 4).map(({ conversa: c, programada: p, depois }) => (
                <button key={p.id} type="button" className="ca-agenda" onClick={() => abrir(c.id)}>
                  <strong>{dia(p.em, agora)}</strong>
                  <span>{c.nome}, {diaHora(p.em, agora).split(", ")[1]}<small>{p.texto}{depois > 0 ? ` Mais ${depois} depois.` : ""}</small></span>
                </button>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
