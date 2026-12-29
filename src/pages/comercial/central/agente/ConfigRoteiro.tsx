import { roteiroDe, textoDaProposta, type Alerta, type ConfigAgentes, type Roteiro } from "@/lib/central/agente";
import { motivoParaNaoApagar, mover, novoId } from "@/lib/central/central";
import type { EstadoCentral, Pergunta } from "@/lib/central/tipos";
import type { Agir } from "../useCentral";
import { Campo, Chave, Criar, Dinheiro, Escolha, Frases, Secao, Tirar } from "./partes";

export function ConfigRoteiro({ estado, agir, config, mudar, teseId, setTeseId }: {
  estado: EstadoCentral; agir: Agir; config: ConfigAgentes; mudar: (f: (c: ConfigAgentes) => ConfigAgentes) => void; teseId: string; setTeseId: (id: string) => void;
}) {
  const tese = estado.teses.find((t) => t.id === teseId) ?? estado.teses[0];
  const r = roteiroDe(config.roteiros, tese?.id ?? null);
  const m = (p: Partial<Roteiro>) => mudar((c) => ({ ...c, roteiros: { ...c.roteiros, [tese.id]: { ...roteiroDe(c.roteiros, tese.id), ...p } } }));
  // Perguntas e palavras são as mesmas de Ajustes: mudar aqui muda lá.
  const naTese = (f: (t: EstadoCentral["teses"][number]) => EstadoCentral["teses"][number]) => agir({ tipo: "ajustar", mudar: (e) => ({ ...e, teses: e.teses.map((t) => (t.id === tese.id ? f(t) : t)) }) });
  const pergunta = (id: string, p: Partial<Pergunta>) => naTese((t) => ({ ...t, perguntas: t.perguntas.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const alerta = (id: string, p: Partial<Alerta>) => m({ alertas: r.alertas.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const criarTese = (nome: string) => {
    const [, id] = novoId(estado, "teses");
    agir({ tipo: "ajustar", mudar: (e) => ({ ...novoId(e, "teses")[0], teses: [...e.teses, { id, nome, palavras: nome.toLowerCase(), robo: true, perguntas: [], documentos: [], retornos: [] }] }) });
    setTeseId(id);
  };
  const impede = tese ? motivoParaNaoApagar(estado, "tese", tese.id) : null;
  return <div className="ag-duas">
    <nav className="ag-menu" aria-label="Teses"><div className="ag-opcoes">
      {estado.teses.map((t) => { const x = roteiroDe(config.roteiros, t.id); return <button key={t.id} type="button" aria-current={t.id === tese?.id ? "true" : undefined} onClick={() => setTeseId(t.id)}>
        <b>{t.nome}</b><span className={x.ligado ? "ag-ponto on" : "ag-ponto"}>{!x.ligado ? "Desligada" : x.honorarios === "tabela" ? "Valor na tabela" : "Você define o valor"}</span></button>; })}</div>
      <Criar rotulo="Nova tese" criar={criarTese} />
    </nav>
    {tese && <div className="ag-corpo" key={tese.id}>
      <Chave rotulo={`${tese.nome} ${r.ligado ? "ligada" : "desligada"}`} ajuda="Desligada, a agente chama uma pessoa quando o assunto for este" ligado={r.ligado} mudar={(ligado) => m({ ligado })} />
      <Secao titulo="Como ela reconhece o assunto">
        <Campo rotulo="Palavras que a pessoa costuma usar" linhas={2} valor={tese.palavras} mudar={(palavras) => naTese((t) => ({ ...t, palavras }))} />
      </Secao>
      <Secao titulo="Perguntas" ajuda="Uma por vez, nesta ordem.">
        {tese.perguntas.length === 0 && <p className="ag-nota">Sem perguntas, ela passa direto para você.</p>}
        {tese.perguntas.map((p, i) => <div key={p.id} className="ag-pergunta"><b>{i + 1}</b><div>
          <textarea rows={2} aria-label={`Pergunta ${i + 1}`} value={p.texto} onChange={(e) => pergunta(p.id, { texto: e.target.value })} />
          <div className="ag-item">
            <button type="button" disabled={!i} aria-label={`Subir pergunta ${i + 1}`} onClick={() => naTese((t) => ({ ...t, perguntas: mover(t.perguntas, i, i - 1) }))}>↑</button>
            <button type="button" disabled={i === tese.perguntas.length - 1} aria-label={`Descer pergunta ${i + 1}`} onClick={() => naTese((t) => ({ ...t, perguntas: mover(t.perguntas, i, i + 1) }))}>↓</button>
            <Tirar nome={`pergunta ${i + 1}`} tirar={() => { naTese((t) => ({ ...t, perguntas: t.perguntas.filter((x) => x.id !== p.id).map((x) => (x.se?.perguntaId === p.id ? { ...x, se: undefined } : x)) })); m({ alertas: r.alertas.filter((x) => x.perguntaId !== p.id) }); }} />
          </div>
          {i > 0 && <details className="ag-cond" open={!!p.se}><summary>{p.se ? "Só em alguns casos" : "Perguntar sempre"}</summary>
            <div className="ag-item"><select aria-label={`Depende de qual pergunta, na ${i + 1}`} value={p.se?.perguntaId ?? ""} onChange={(e) => pergunta(p.id, { se: e.target.value ? { perguntaId: e.target.value, palavra: p.se?.palavra ?? "" } : undefined })}>
              <option value="">Perguntar sempre</option>{tese.perguntas.slice(0, i).map((x, j) => <option key={x.id} value={x.id}>Se na {j + 1}: {x.texto}</option>)}</select>
              {p.se && <input aria-label={`Palavras da condição, na ${i + 1}`} placeholder="a resposta tiver, ex.: MEI" value={p.se.palavra} onChange={(e) => pergunta(p.id, { se: { perguntaId: p.se!.perguntaId, palavra: e.target.value } })} />}</div></details>}
        </div></div>)}
        <Criar rotulo="Nova pergunta" criar={(texto) => agir({ tipo: "ajustar", mudar: (e) => { const [y, id] = novoId(e, "q"); return { ...y, teses: y.teses.map((t) => (t.id === tese.id ? { ...t, perguntas: [...t.perguntas, { id, texto }] } : t)) }; } })} />
      </Secao>
      <Secao titulo="Sinais de alerta" ajuda="Se acontecer, ela para e chama você.">
        {r.alertas.map((x) => <div key={x.id} className="ag-alerta">
          <Campo rotulo="Motivo" valor={x.motivo} mudar={(motivo) => alerta(x.id, { motivo })} />
          <div className="ag-item"><select aria-label={`Em qual resposta, em ${x.motivo}`} value={x.perguntaId} onChange={(e) => alerta(x.id, { perguntaId: e.target.value })}><option value="">Em qualquer resposta</option>{tese.perguntas.map((p, j) => <option key={p.id} value={p.id}>Na {j + 1}: {p.texto}</option>)}</select>
            <select aria-label={`Condição, em ${x.motivo}`} value={x.modo} onChange={(e) => alerta(x.id, { modo: e.target.value as Alerta["modo"] })}><option value="tem">se tiver</option><option value="nao_tem">se não tiver</option><option value="acima">se for acima de</option></select></div>
          <div className="ag-item"><input aria-label={`Palavras ou valor, em ${x.motivo}`} placeholder={x.modo === "acima" ? "Ex.: 100 mil" : "Palavras, separadas por vírgula"} value={x.valor} onChange={(e) => alerta(x.id, { valor: e.target.value })} />
            <Tirar nome={x.motivo} tirar={() => m({ alertas: r.alertas.filter((y) => y.id !== x.id) })} /></div></div>)}
        <Criar rotulo="Novo sinal, ex.: carro de outro estado" criar={(motivo) => { let n = r.alertas.length + 1; while (r.alertas.some((x) => x.id === `al-${n}`)) n += 1; m({ alertas: [...r.alertas, { id: `al-${n}`, motivo, perguntaId: "", modo: "tem", valor: "" }] }); }} />
      </Secao>
      <Secao titulo="Explicação do caminho" ajuda="Ela manda depois das perguntas. Fale do caminho, sem dizer que a pessoa tem direito.">
        <Campo rotulo="Texto" linhas={3} valor={r.explicacao} mudar={(explicacao) => m({ explicacao })} />
      </Secao>
      <Secao titulo="Honorários">
        <Escolha rotulo="Honorários" valor={r.honorarios} mudar={(honorarios) => m({ honorarios })} opcoes={[
          { id: "tabela", nome: "Valor da tabela", ajuda: "Já vem preenchido quando você aceita o caso." },
          { id: "ela_define", nome: "Você define em cada caso", ajuda: "Ela espera você escrever o valor." }]} />
        {r.honorarios === "tabela" && <><div className="ag-lado"><Dinheiro rotulo="Valor, em reais" valor={r.valor} mudar={(valor) => m({ valor })} />
          <Campo rotulo="Forma de pagamento" valor={r.forma} mudar={(forma) => m({ forma })} /></div>
          <Campo rotulo="Como ela explica para a pessoa" linhas={4} valor={r.textoHonorarios} mudar={(textoHonorarios) => m({ textoHonorarios })} dica={textoDaProposta({ ...r, textoHonorarios: "" }, r.valor, r.forma)} /></>}
      </Secao>
      <Secao titulo="Contrato" ajuda="O texto vem dos modelos do escritório, nunca da IA.">
        <Frases nome="Documento" itens={r.documentos} mudar={(documentos) => m({ documentos })} novo="Mais um documento para assinar" />
        <Chave rotulo="Pode sair sem o seu toque" ajuda={r.honorarios === "tabela" ? "Só vale se a agente estiver no modo Sozinha" : "Precisa de valor na tabela"} ligado={r.contratoSozinha && r.honorarios === "tabela"} mudar={(contratoSozinha) => r.honorarios === "tabela" && m({ contratoSozinha })} />
      </Secao>
      {impede ? <p className="ag-nota">Para tirar esta tese: {impede}</p> : estado.teses.length > 1 && <Tirar nome={`a tese ${tese.nome}`} tirar={() => { agir({ tipo: "ajustar", mudar: (e) => ({ ...e, teses: e.teses.filter((t) => t.id !== tese.id) }) }); setTeseId(""); }} />}
    </div>}
  </div>;
}
