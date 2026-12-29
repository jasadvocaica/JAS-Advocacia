import { ChartNoAxesColumn } from "lucide-react";
import { useState, type ReactNode } from "react";
import { eu, moeda, tempoCurto } from "@/lib/central/central";
import { equipeAgora, resultados, type Linha } from "@/lib/central/painel";
import type { EstadoCentral } from "@/lib/central/tipos";
import { Cabecalho } from "./partes";

const PERIODOS: [string, number | null][] = [["7 dias", 7], ["30 dias", 30], ["Tudo", null]];

function Tabela({ titulo, coluna, linhas }: { titulo: string; coluna: string; linhas: Linha[] }) {
  return (
    <section>
      <h2>{titulo}</h2>
      <table>
        <thead><tr><th scope="col">{coluna}</th><th scope="col">Leads</th><th scope="col">Propostas</th><th scope="col">Fechados</th></tr></thead>
        <tbody>{linhas.map((l) => <tr key={l.nome}><th scope="row">{l.nome}</th><td>{l.leads}</td><td>{l.propostas}</td><td>{l.fechados}</td></tr>)}</tbody>
      </table>
    </section>
  );
}

export function Resultados({ estado, agora, teste }: { estado: EstadoCentral; agora: number; teste: ReactNode }) {
  const [dias, setDias] = useState<number | null>(30);
  if (!eu(estado).gestora) return <div className="ca-tela"><Cabecalho titulo="Resultados">{teste}</Cabecalho><div className="ca-vazio"><ChartNoAxesColumn size={40} strokeWidth={1.4} aria-hidden="true" /><p>Só a gestora vê os resultados.</p></div></div>;
  const r = resultados(estado, agora, dias);
  return (
    <div className="ca-tela">
      <Cabecalho titulo="Resultados">{teste}</Cabecalho>
      <div className="ca-seg" role="group" aria-label="Período">
        {PERIODOS.map(([nome, d]) => <button key={nome} type="button" aria-pressed={dias === d} onClick={() => setDias(d)}>{nome}</button>)}
      </div>
      <dl className="ca-numeros">
        <div><dt>Leads</dt><dd>{r.leads}</dd></div>
        <div><dt>Fechados</dt><dd>{r.fechados}{r.valor > 0 && <small>{moeda(r.valor)}</small>}</dd></div>
        <div><dt>Propostas</dt><dd>{r.propostas}</dd></div>
        <div><dt title="Metade das pessoas foi atendida nesse tempo">Primeira resposta em</dt><dd>{r.respostaMin === null ? "Sem dados" : tempoCurto(r.respostaMin * 60_000)}</dd></div>
      </dl>
      {r.leads === 0 ? <p className="ca-nada">Nenhum lead neste período.</p> : <div className="ca-tabelas">
        <Tabela titulo="Por tese" coluna="Tese" linhas={r.porTese} />
        <Tabela titulo="De onde vieram" coluna="Origem" linhas={r.porOrigem} />
        <section>
          <h2>Por que não seguiram</h2>
          {r.perdas.length === 0 ? <p className="ca-nada">Ninguém desistiu neste período.</p>
            : <table><thead><tr><th scope="col">Motivo</th><th scope="col">Leads</th></tr></thead><tbody>{r.perdas.map((p) => <tr key={p.nome}><th scope="row">{p.nome}</th><td>{p.quantos}</td></tr>)}</tbody></table>}
        </section>
        <section>
          <h2>Equipe agora</h2>
          <table><thead><tr><th scope="col">Pessoa</th><th scope="col">Conversas</th><th scope="col">Sem retorno</th></tr></thead>
            <tbody>{equipeAgora(estado, agora).map((p) => <tr key={p.id}><th scope="row">{p.nome}</th><td>{p.conversas}</td><td>{p.semRetorno}</td></tr>)}</tbody></table>
        </section>
      </div>}
    </div>
  );
}
