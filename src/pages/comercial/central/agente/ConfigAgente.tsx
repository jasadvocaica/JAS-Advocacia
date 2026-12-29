import { agenteNovo, custoReais, MODELOS, reais, TRAVAS, type Agente, type ConfigAgentes, type Gatilho } from "@/lib/central/agente";
import type { EstadoCentral } from "@/lib/central/tipos";
import { Campo, Chave, Criar, Dinheiro, Escolha, Frases, Secao, Tirar } from "./partes";

type Mudar = (f: (c: ConfigAgentes) => ConfigAgentes) => void;
/** Tamanho médio usado na estimativa: 6 mil palavras-pedaço lidas e 500 escritas por resposta. */
const porResposta = (modelo: string) => custoReais(modelo, 6000, 500);
const seguinte = (ids: string[], p: string) => { let n = ids.length + 1; while (ids.includes(`${p}-${n}`)) n += 1; return `${p}-${n}`; };

export function ConfigAgente({ estado, config, mudar, setorId, setSetorId, criarSetor }: {
  estado: EstadoCentral; config: ConfigAgentes; mudar: Mudar; setorId: string; setSetorId: (id: string) => void; criarSetor: (nome: string) => void;
}) {
  const setor = estado.setores.find((s) => s.id === setorId) ?? estado.setores[0];
  const a = config.agentes.find((x) => x.setorId === setor.id);
  const m = (p: Partial<Agente>) => mudar((c) => ({ ...c, agentes: c.agentes.map((x) => (x.id === a!.id ? { ...x, ...p } : x)) }));
  const g = (id: string, p: Partial<Gatilho>) => m({ gatilhos: a!.gatilhos.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  return <div className="ag-duas">
    <nav className="ag-menu" aria-label="Setores"><div className="ag-opcoes">
      {estado.setores.map((s) => { const x = config.agentes.find((y) => y.setorId === s.id); return <button key={s.id} type="button" aria-current={s.id === setor.id ? "true" : undefined} onClick={() => setSetorId(s.id)}>
        <b>{s.nome}</b><span className={x?.ligado ? "ag-ponto on" : "ag-ponto"}>{x ? `${x.nome}, ${x.ligado ? "ligada" : "desligada"}` : "Sem agente"}</span></button>; })}</div>
      <Criar rotulo="Novo setor" criar={criarSetor} />
    </nav>
    {!a ? <div className="ag-vazio"><h3>{setor.nome} ainda não tem agente</h3><p>Ela começa desligada, só para entender o pedido e passar para a equipe.</p>
      <Criar rotulo="Nome da agente" botao="Criar agente" criar={(nome) => mudar((c) => ({ ...c, agentes: [...c.agentes, agenteNovo(seguinte(c.agentes.map((x) => x.id), "agente"), setor.id, nome)] }))} /></div>
    : <div className="ag-corpo" key={a.id}>
      <Chave rotulo={`${a.nome} ${a.ligado ? "ligada" : "desligada"}`} ajuda={`Atende quem chega em ${setor.nome}`} ligado={a.ligado} mudar={(ligado) => m({ ligado })} />
      <Secao titulo="Quem ela é">
        <Campo rotulo="Nome" valor={a.nome} mudar={(nome) => m({ nome })} />
        <Campo rotulo="Como ela chama quem decide" valor={a.responsavel} mudar={(responsavel) => m({ responsavel })} dica="Ex.: a Dra. Juliana" />
        <Campo rotulo="Primeira mensagem" linhas={2} valor={a.saudacao} mudar={(saudacao) => m({ saudacao })} ajuda="{agente} vira o nome dela. Diga que o atendimento é automático." />
        <Campo rotulo="Jeito de falar" linhas={3} valor={a.jeito} mudar={(jeito) => m({ jeito })} />
      </Secao>
      <Secao titulo="Até onde ela vai">
        <Escolha rotulo="Até onde ela vai" valor={a.caminho} mudar={(caminho) => m({ caminho })} opcoes={[
          { id: "contrato", nome: "Até o contrato", ajuda: "Pergunta, monta a ficha, manda a proposta e o contrato." },
          { id: "triagem", nome: "Só entende e passa", ajuda: "Anota o pedido e chama a equipe do setor." }]} />
        {a.caminho === "contrato" && <><h4>Quem libera o contrato</h4>
          <Escolha rotulo="Quem libera o contrato" valor={a.contrato} mudar={(contrato) => m({ contrato })} opcoes={[
            { id: "toque", nome: "Com o seu toque", ajuda: "Ela prepara tudo, você confere e libera." },
            { id: "sozinha", nome: "Sozinha", ajuda: "Só nas teses que você liberar, com o valor da tabela e sem sinal de alerta." }]} />
          <p className="ag-nota">Nos dois jeitos, é você quem aceita o caso antes da proposta.</p></>}
      </Secao>
      <Secao titulo="Quando ela chama uma pessoa" ajuda="As palavras valem no teste. Com a IA ligada, ela também entende o sentido.">
        {a.gatilhos.map((x) => <details key={x.id} className="ag-abre"><summary><b>{x.quando}</b><span>{x.acao === "chamar" ? "Chama uma pessoa" : "Responde e segue"}</span></summary>
          <Campo rotulo="Situação" valor={x.quando} mudar={(quando) => g(x.id, { quando })} />
          <Campo rotulo="Palavras, separadas por vírgula" linhas={2} valor={x.palavras} mudar={(palavras) => g(x.id, { palavras })} />
          <Campo rotulo="O que ela responde" linhas={2} valor={x.texto} mudar={(texto) => g(x.id, { texto })} />
          <div className="ag-item"><select aria-label="O que ela faz" value={x.acao} onChange={(e) => g(x.id, { acao: e.target.value as Gatilho["acao"] })}><option value="chamar">Chama uma pessoa</option><option value="responder">Responde e segue</option></select>
            <Tirar nome={x.quando} tirar={() => m({ gatilhos: a.gatilhos.filter((y) => y.id !== x.id) })} /></div></details>)}
        <Criar rotulo="Nova situação" criar={(quando) => m({ gatilhos: [...a.gatilhos, { id: seguinte(a.gatilhos.map((x) => x.id), "g"), quando, palavras: "", acao: "chamar", texto: "Vou chamar {responsavel} para falar com você." }] })} />
      </Secao>
      <Secao titulo="O que ela nunca faz">
        <Frases nome="Nunca" itens={a.nunca} mudar={(nunca) => m({ nunca })} novo="Mais uma coisa que ela nunca faz" />
        <div className="ag-travas"><b>Travas do sistema, sempre ligadas</b><ul>{TRAVAS.map((t) => <li key={t}>{t}</li>)}</ul></div>
      </Secao>
      <Secao titulo="Inteligência e gasto" ajuda="Estimativa por resposta. A OpenAI cobra em dólar, na sua conta.">
        <Escolha rotulo="Modelo" valor={a.modelo} mudar={(modelo) => m({ modelo })} opcoes={MODELOS.map((x) => ({ id: x.id as string, nome: x.nome, ajuda: `Cerca de ${reais(Math.max(0.01, porResposta(x.id)))} por resposta` }))} />
        <Dinheiro rotulo="Limite por mês, em reais" valor={a.tetoMes} mudar={(v) => m({ tetoMes: Math.min(v ?? 0, 10_000) })} />
        <p className="ag-nota">{a.tetoMes > 0 ? `Dá para umas ${Math.floor(a.tetoMes / porResposta(a.modelo)).toLocaleString("pt-BR")} respostas. No limite, ela para e a equipe continua.` : "Com zero, a IA não responde."}</p>
      </Secao>
      {config.agentes.length > 1 && <Tirar nome={`a agente ${a.nome}`} tirar={() => mudar((c) => ({ ...c, agentes: c.agentes.filter((x) => x.id !== a.id) }))} />}
    </div>}
  </div>;
}
