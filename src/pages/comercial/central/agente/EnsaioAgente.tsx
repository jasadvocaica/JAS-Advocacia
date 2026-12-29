import { useEffect, useRef, useState } from "react";
import { atendimentoNovo, avancar, perguntasDaPessoa, porQuePrecisaDoToque, reais, receber, roteiroDe, textoDaProposta, type Atendimento, type ConfigAgentes, type Contexto, type Passo } from "@/lib/central/agente";
import type { EstadoCentral } from "@/lib/central/tipos";
import type { LigacaoAgente } from "./ligacao";
import { Campo, Dinheiro } from "./partes";

const ETAPAS: [Atendimento["etapa"][], string][] = [[["assunto"], "Assunto"], [["perguntas"], "Perguntas"], [["ficha"], "Você aceita"], [["proposta"], "Proposta"], [["dados"], "Dados"], [["contrato"], "Contrato"], [["assinatura"], "Assinatura"], [["concluido"], "Fechado"]];
/** Quem escreve no ensaio é inventado. */
const PESSOA = "Bruna Sales (inventada)";

export function EnsaioAgente({ estado, config, ligacao, comIA }: { estado: EstadoCentral; config: ConfigAgentes; ligacao?: LigacaoAgente; comIA: boolean }) {
  const [agenteId, setAgenteId] = useState(config.agentes.find((a) => a.ligado)?.id ?? config.agentes[0].id);
  const agente = config.agentes.find((a) => a.id === agenteId) ?? config.agentes[0];
  const c: Contexto = { agente, teses: estado.teses, roteiros: config.roteiros };
  const [at, setAt] = useState<Atendimento>(atendimentoNovo);
  const [texto, setTexto] = useState("");
  const [usarIA, setUsarIA] = useState(false);
  const [espera, setEspera] = useState(false);
  const [erro, setErro] = useState("");
  const vez = useRef(0);
  const fim = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = fim.current?.parentElement; if (el) el.scrollTop = el.scrollHeight; }, [at.falas.length, espera]);
  const zerar = () => { vez.current += 1; setAt(atendimentoNovo()); setErro(""); setEspera(false); setTexto(""); };
  const mandar = async (t: string) => {
    if (!t.trim() || espera) return;
    setTexto(""); setErro("");
    // Com uma pessoa no comando a IA não é chamada: não gasta e não escreve.
    if (!(comIA && usarIA && ligacao) || at.pessoa || !agente.ligado) { setAt(receber(c, at, t)); return; }
    const minha = ++vez.current;
    setEspera(true);
    try {
      const leitura = await ligacao.entender({ agente, teses: estado.teses.map(({ id, nome, palavras, perguntas }) => ({ id, nome, palavras, perguntas })), roteiros: config.roteiros, atendimento: at, texto: t });
      if (vez.current === minha) setAt(receber(c, at, t, leitura));
    } catch (e) { if (vez.current === minha) { setErro((e as Error).message); setTexto(t); } }
    finally { if (vez.current === minha) setEspera(false); }
  };
  const passo = (p: Passo) => setAt(avancar(c, at, p));
  const tese = estado.teses.find((t) => t.id === at.teseId);
  const passoAtual = ETAPAS.findIndex(([e]) => e.includes(at.etapa));
  const comecos = estado.teses.filter((t) => roteiroDe(config.roteiros, t.id).ligado).slice(0, 8);
  return <div className="ag-ensaio">
    <div className="ag-ensaio-topo">
      {config.agentes.length > 1 && <select aria-label="Agente do teste" value={agente.id} onChange={(e) => { setAgenteId(e.target.value); zerar(); }}>{config.agentes.map((a) => <option key={a.id} value={a.id}>{a.nome}, {estado.setores.find((s) => s.id === a.setorId)?.nome}</option>)}</select>}
      {comIA && <label className="ag-check"><input type="checkbox" checked={usarIA} onChange={(e) => setUsarIA(e.target.checked)} />Usar a IA de verdade (gasta crédito)</label>}
      <button type="button" onClick={zerar}>Começar de novo</button>
    </div>
    {agente.caminho === "contrato" && <ol className="ag-etapas" aria-label="Andamento">{ETAPAS.map(([, nome], i) => <li key={nome} className={i < passoAtual ? "foi" : i === passoAtual ? "agora" : ""} aria-current={i === passoAtual ? "step" : undefined}>{nome}</li>)}</ol>}
    <div className="ag-ensaio-corpo">
      <div className="ag-vez" aria-live="polite">
        {at.toque === "caso" && <AceitarCaso key={`${at.teseId}`} c={c} at={at} passo={passo} />}
        {at.toque === "contrato" && <div className="ag-toque"><h3>Conferir e liberar o contrato</h3><p>{at.caso?.valor ? reais(at.caso.valor) : ""}{at.caso?.forma ? `${at.caso.valor ? ", " : ""}${at.caso.forma}` : ""}</p>
          <ul>{roteiroDe(config.roteiros, at.teseId).documentos.map((d, i) => <li key={i}>{d}</li>)}</ul>
          <button type="button" className="ag-pri" onClick={() => passo({ tipo: "liberar_contrato" })}>Conferi, pode enviar</button>
          <small>Pediu o seu toque porque {porQuePrecisaDoToque(c, at)[0]}.</small></div>}
        {at.toque === "assinar" && <div className="ag-toque"><h3>Falta a sua assinatura</h3><p>A pessoa já assinou.</p><button type="button" className="ag-pri" onClick={() => passo({ tipo: "responsavel_assinou" })}>Assinei</button></div>}
        {at.pessoa && <div className="ag-toque am"><h3>É com você agora</h3><p>{at.pessoa}.</p><button type="button" onClick={() => passo({ tipo: "devolver" })}>Devolver para {agente.nome}</button></div>}
      </div>
      <section className="ag-conversa" aria-label="Conversa de teste">
        <header><b>{PESSOA}</b><span className={at.pessoa || at.toque ? "ag-ponto am" : "ag-ponto on"}>{at.pessoa ? "Com uma pessoa do escritório" : at.toque ? "Esperando você" : `Com ${agente.nome}`}</span></header>
        <div className="ag-falas" aria-live="polite">
          {at.falas.length === 0 && <div className="ag-vazio"><p>Escreva como se fosse a pessoa, ou comece por aqui:</p><div className="ag-chips">
            {comecos.map((t) => <button key={t.id} type="button" onClick={() => void mandar(`Oi, queria saber sobre ${t.nome.toLowerCase().replace("ipva", "IPVA")}`)}>{t.nome}</button>)}</div></div>}
          {at.falas.map((f, i) => f.de === "sistema" ? <p key={i} className="ag-aviso">{f.texto}</p> : <p key={i} className={`ag-fala ${f.de}`}>{f.texto}</p>)}
          {espera && <p className="ag-aviso">{agente.nome} está lendo…</p>}
          <div ref={fim} />
        </div>
        {erro && <p className="ag-erro" role="alert">{erro}</p>}
        <footer>
          {at.etapa === "dados" && !at.pessoa && <button type="button" onClick={() => passo({ tipo: "preencheu_dados" })}>A pessoa preencheu os dados no link</button>}
          {at.etapa === "assinatura" && !at.toque && <button type="button" onClick={() => passo({ tipo: "pessoa_assinou" })}>A pessoa assinou</button>}
          {(at.etapa === "dados" || at.etapa === "assinatura") && !at.pessoa && !at.toque && <button type="button" onClick={() => passo({ tipo: "passou_um_dia" })}>Passou 1 dia sem resposta</button>}
          <form onSubmit={(e) => { e.preventDefault(); void mandar(texto); }}>
            <input aria-label="Escrever como a pessoa" placeholder="Escreva como a pessoa" value={texto} onChange={(e) => setTexto(e.target.value)} />
            <button type="submit" className="ag-pri" disabled={!texto.trim() || espera}>Mandar</button></form>
        </footer>
      </section>
      <aside className="ag-lateral" aria-label="Ficha do teste">
        <h3>Ficha</h3>
        {!tese ? <p className="ag-nota">Vai se preenchendo durante a conversa.</p> : <dl><div><dt>Assunto</dt><dd>{tese.nome}</dd></div>
          {perguntasDaPessoa(tese, at.respostas).map((p) => <div key={p.id}><dt>{p.texto}</dt><dd className={at.respostas[p.id] ? "" : "falta"}>{at.respostas[p.id] ?? "Falta"}</dd></div>)}
          {at.caso && <div><dt>Honorários</dt><dd>{at.caso.valor ? reais(at.caso.valor) : at.caso.forma || "Combinados no texto"}</dd></div>}</dl>}
        <small>{comIA && usarIA ? "Número comprido é escondido antes de ir para a IA." : "Sem IA, o teste segue regras simples: ela não entende tudo o que a IA vai entender."}</small>
      </aside>
    </div>
  </div>;
}

function AceitarCaso({ c, at, passo }: { c: Contexto; at: Atendimento; passo: (p: Passo) => void }) {
  const r = roteiroDe(c.roteiros, at.teseId), tabela = r.honorarios === "tabela";
  const [valor, setValor] = useState<number | null>(tabela ? r.valor : null);
  const [forma, setForma] = useState(tabela ? r.forma : "");
  const [texto, setTexto] = useState(tabela ? textoDaProposta(r, r.valor, r.forma) : "");
  const [mexeu, setMexeu] = useState(false);
  const mudar = (v: number | null, f: string) => { setValor(v); setForma(f); if (!mexeu) setTexto(textoDaProposta(r, v, f)); };
  return <div className="ag-toque"><h3>Você aceita este caso?</h3><p>Confira a ficha e os honorários.</p>
    <Dinheiro rotulo="Valor, em reais" valor={valor} mudar={(v) => mudar(v, forma)} />
    <Campo rotulo="Forma de pagamento" valor={forma} mudar={(f) => mudar(valor, f)} />
    <Campo rotulo="O que ela vai explicar" linhas={4} valor={texto} mudar={(t) => { setMexeu(true); setTexto(t); }} />
    <div className="ag-item"><button type="button" className="ag-pri" disabled={!texto.trim()} onClick={() => passo({ tipo: "aceitar_caso", valor, forma, texto })}>Aceitar o caso</button>
      <button type="button" onClick={() => passo({ tipo: "recusar_caso" })}>Não aceitar</button></div></div>;
}
