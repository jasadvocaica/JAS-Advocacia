import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { agrupar, eu, filtrar, nomePessoa, nomeSetor, podeVer, SEM_FILTRO, setorAtual, linhaDeTempo, situacao, teseDa, ultimaDeGente, type Filtros } from "@/lib/central/central";
import { LEADS_DE_TESTE } from "@/lib/central/dados-ficticios";
import type { Conversa, EstadoCentral, Situacao } from "@/lib/central/tipos";
import { useCentral, type Agir } from "./useCentral";
import { PainelConversa } from "./PainelConversa";
import { PainelFicha } from "./PainelFicha";
import { Ajustes } from "./Ajustes";
import "./central.css";

const TITULO: Record<Situacao, string> = {
  sem_retorno: "Sem retorno do escritório", responder: "Para responder", chamar: "Chamar hoje",
  sem_proximo: "Sem próximo contato marcado", esperando: "Esperando a pessoa", encerrada: "Encerradas",
};

/** No celular a conversa abre por cima de tudo, inclusive do cabeçalho e do botão do assistente. */
function useCelular() {
  const consulta = "(max-width: 859px)";
  const [sim, setSim] = useState(() => window.matchMedia?.(consulta).matches ?? false);
  useEffect(() => {
    const m = window.matchMedia?.(consulta);
    if (!m) return;
    const f = () => setSim(m.matches);
    m.addEventListener?.("change", f);
    return () => m.removeEventListener?.("change", f);
  }, []);
  return sim;
}

type Aba = "conversas" | "funil" | "ajustes";

export default function CentralAtendimento({ preparar }: { preparar?: (e: EstadoCentral) => EstadoCentral }) {
  const { estado, agora, agir, recomecar } = useCentral(preparar);
  const [aba, setAba] = useState<Aba>("conversas");
  const [abertaId, setAbertaId] = useState<string | null>(null);
  const [fichaAberta, setFichaAberta] = useState(false);
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTRO);
  const [proximoLead, setProximoLead] = useState(0);
  const [aviso, setAviso] = useState("");

  const celular = useCelular();
  const aberta = estado.conversas.find((c) => c.id === abertaId && podeVer(estado, c)) ?? null;
  const abrir = (id: string) => { setAba("conversas"); setAbertaId(id); setFichaAberta(false); agir({ tipo: "lida", id }); };
  const pendentes = estado.conversas.filter((c) => podeVer(estado, c) && ["sem_retorno", "responder"].includes(situacao(estado, c, agora))).length;

  const chegarLead = () => {
    const l = LEADS_DE_TESTE[proximoLead % LEADS_DE_TESTE.length];
    setProximoLead((n) => n + 1);
    agir({ tipo: "nova_conversa", ...l });
    setAba("conversas"); setAbertaId(null); setFiltros(SEM_FILTRO);
    setAviso(`${l.nome} acabou de escrever. Está em “Para responder”.`);
  };

  const classes = `${aberta ? " tem-conversa" : ""}${aberta && fichaAberta ? " tem-ficha" : ""}`;
  const paineis = aberta && (
    <>
      <PainelConversa key={`c-${aberta.id}`} estado={estado} conversa={aberta} agora={agora} agir={agir} voltar={() => setAbertaId(null)} verFicha={() => setFichaAberta(true)} />
      <PainelFicha key={`f-${aberta.id}`} estado={estado} conversa={aberta} agora={agora} agir={agir} voltar={() => setFichaAberta(false)} />
    </>
  );

  return (
    <div className="ca">
      <section className="ca-teste" aria-label="Modo de teste">
        <p><strong>Modo de teste.</strong> Pessoas e casos inventados. Nada é enviado e nada vai para o sistema.</p>
        <div className="ca-linha">
          <button type="button" onClick={chegarLead}>Chegou lead novo</button>
          <button type="button" onClick={() => { agir({ tipo: "adiantar", ms: 3_600_000 }); setAviso("O relógio do teste andou 1 hora. Veja quem ficou sem retorno."); }}>Passar 1 hora</button>
          <button type="button" onClick={() => { recomecar(); setAbertaId(null); setAba("conversas"); setFiltros(SEM_FILTRO); setProximoLead(0); setAviso("O teste voltou para o começo."); }}>Recomeçar o teste</button>
        </div>
        <p role="status" className="ca-status">{aviso}</p>
      </section>

      <header className="ca-topo">
        <h1>Atendimento</h1>
        <label className="ca-vercomo">Ver como
          <select id="ca-ver-como" value={estado.euId} onChange={(ev) => { agir({ tipo: "ver_como", pessoaId: ev.target.value }); setAbertaId(null); setAviso(""); }}>
            {estado.pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.gestora ? ", gestora" : ""}</option>)}
          </select>
        </label>
        <nav aria-label="Partes da central">
          {([["conversas", `Conversas${pendentes ? ` (${pendentes})` : ""}`], ["funil", "Funil"], ["ajustes", "Ajustes"]] as [Aba, string][]).map(([id, nome]) => (
            <button key={id} type="button" aria-current={aba === id ? "page" : undefined} onClick={() => { setAba(id); if (id !== "conversas") setAbertaId(null); }}>{nome}</button>
          ))}
        </nav>
      </header>

      {aba === "conversas" && (
        <div className={`ca-paineis${classes}`}>
          <Lista estado={estado} agora={agora} filtros={filtros} setFiltros={setFiltros} abertaId={abertaId} abrir={abrir} />
          {!paineis && <div className="ca-vazio"><p>Escolha uma conversa na lista.</p><p>Quem está sem retorno aparece primeiro.</p></div>}
          {paineis && (celular ? createPortal(<div className={`ca ca-cheia${classes}`}>{paineis}</div>, document.body) : paineis)}
        </div>
      )}
      {aba === "funil" && <Funil estado={estado} agora={agora} agir={agir} abrir={abrir} />}
      {aba === "ajustes" && (eu(estado).gestora
        ? <Ajustes estado={estado} agir={agir} />
        : <div className="ca-vazio"><p>Só a gestora muda os ajustes.</p><p>Troque em “Ver como” para voltar.</p></div>)}
    </div>
  );
}

function Lista({ estado, agora, filtros, setFiltros, abertaId, abrir }: {
  estado: EstadoCentral; agora: number; filtros: Filtros; setFiltros: (f: Filtros) => void; abertaId: string | null; abrir: (id: string) => void;
}) {
  const [verEncerradas, setVerEncerradas] = useState(false);
  const mudar = (p: Partial<Filtros>) => setFiltros({ ...filtros, ...p });
  const grupos = useMemo(() => agrupar(estado, filtrar(estado, filtros), agora), [estado, filtros, agora]);
  const porSetor = (id: string) => filtrar(estado, { ...SEM_FILTRO, setorId: id }).filter((c) => !c.encerrada).length;
  const temFiltro = !!(filtros.setorId || filtros.busca || filtros.etiquetaId || filtros.teseId || filtros.minhas);
  const visiveis = estado.setores.filter((s) => eu(estado).gestora || eu(estado).setorIds.includes(s.id));
  return (
    <div className="ca-lista">
      <div className="ca-setores" role="group" aria-label="Setor">
        <button type="button" aria-pressed={!filtros.setorId} onClick={() => mudar({ setorId: "" })}>Todos</button>
        {visiveis.map((s) => <button key={s.id} type="button" aria-pressed={filtros.setorId === s.id} onClick={() => mudar({ setorId: s.id })}>{s.nome} <span>{porSetor(s.id)}</span></button>)}
      </div>
      <input id="ca-busca" type="search" placeholder="Buscar nome ou palavra da conversa" aria-label="Buscar" value={filtros.busca} onChange={(e) => mudar({ busca: e.target.value })} />
      <div className="ca-filtros">
        <select id="ca-filtro-tese" aria-label="Tese" value={filtros.teseId} onChange={(e) => mudar({ teseId: e.target.value })}>
          <option value="">Todas as teses</option>{estado.teses.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
        </select>
        <select id="ca-filtro-etiqueta" aria-label="Etiqueta" value={filtros.etiquetaId} onChange={(e) => mudar({ etiquetaId: e.target.value })}>
          <option value="">Todas as etiquetas</option>{estado.etiquetas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
        </select>
        <label className="ca-check"><input id="ca-minhas" type="checkbox" checked={filtros.minhas} onChange={(e) => mudar({ minhas: e.target.checked })} />Só as minhas</label>
        {temFiltro && <button type="button" className="ca-link" onClick={() => setFiltros(SEM_FILTRO)}>Limpar filtros</button>}
      </div>
      {grupos.length === 0 && <p className="ca-nada">Nenhuma conversa aqui.{temFiltro ? " Limpe os filtros para ver todas." : ""}</p>}
      {grupos.map((g) => (
        <section key={g.situacao} className={`ca-grupo ${g.situacao}`}>
          <h2>{TITULO[g.situacao]} <span>{g.conversas.length}</span></h2>
          {g.situacao === "encerrada" && !verEncerradas && !filtros.busca
            ? <button type="button" className="ca-link" onClick={() => setVerEncerradas(true)}>Mostrar encerradas</button>
            : g.conversas.map((c) => <Item key={c.id} estado={estado} c={c} agora={agora} s={g.situacao} aberta={c.id === abertaId} abrir={abrir} />)}
        </section>
      ))}
    </div>
  );
}

function Item({ estado, c, agora, s, aberta, abrir }: { estado: EstadoCentral; c: Conversa; agora: number; s: Situacao; aberta: boolean; abrir: (id: string) => void }) {
  const u = ultimaDeGente(c);
  return (
    <button type="button" className="ca-item" aria-current={aberta ? "true" : undefined} onClick={() => abrir(c.id)}>
      <span className="ca-item-topo"><strong>{c.nome}</strong><em>{linhaDeTempo(estado, c, s, agora)}</em></span>
      <span className="ca-item-tese">{c.ficha ? "Cliente" : teseDa(estado, c)?.nome ?? "Assunto a descobrir"}</span>
      <span className="ca-item-texto">{u ? `${u.de === "escritorio" ? "Escritório: " : ""}${u.texto}` : "Sem mensagens"}</span>
      <span className="ca-item-pe">
        {c.passagem ? <b>Passada para {nomeSetor(estado, setorAtual(c))}. Ninguém assumiu ainda.</b>
          : <>{nomeSetor(estado, c.setorId)}, {c.responsavelId ? `com ${nomePessoa(estado, c.responsavelId)}` : "sem responsável"}</>}
        {c.naoLidas > 0 && <i aria-label={`${c.naoLidas} não lidas`}>{c.naoLidas}</i>}
      </span>
      {c.etiquetaIds.length > 0 && <span className="ca-item-etq">{c.etiquetaIds.map((id) => <span key={id}>{estado.etiquetas.find((x) => x.id === id)?.nome}</span>)}</span>}
    </button>
  );
}

function Funil({ estado, agora, agir, abrir }: { estado: EstadoCentral; agora: number; agir: Agir; abrir: (id: string) => void }) {
  const lista = filtrar(estado, SEM_FILTRO);
  return (
    <div className="ca-funil" tabIndex={0} aria-label="Funil por etapa, role para o lado">
      {estado.etapas.map((et) => {
        const cs = lista.filter((c) => c.etapaId === et.id);
        return (
          <section key={et.id}>
            <h2>{et.nome} <span>{cs.length}</span></h2>
            {cs.length === 0 && <p className="ca-nada">Ninguém nesta etapa.</p>}
            {cs.map((c) => {
              const s = situacao(estado, c, agora);
              return (
                <article key={c.id} className={s}>
                  <button type="button" className="ca-link" onClick={() => abrir(c.id)}>{c.nome}</button>
                  <p>{c.ficha ? "Cliente" : teseDa(estado, c)?.nome ?? "Assunto a descobrir"}</p>
                  <p className="ca-sit">{TITULO[s]}</p>
                  <select id={`ca-et-${c.id}`} aria-label={`Etapa de ${c.nome}`} value={c.etapaId} onChange={(e) => agir({ tipo: "etapa", id: c.id, etapaId: e.target.value })}>
                    {estado.etapas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                  </select>
                </article>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
