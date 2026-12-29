import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Bot, ChartNoAxesColumn, MessagesSquare, Search, Settings, SlidersHorizontal, SquareKanban, Sun, X } from "lucide-react";
import { agrupar, eu, filtrar, horaCurta, moeda, nomeSetor, podeVer, SEM_FILTRO, setorAtual, situacao, teseDa, ultimaDeGente, type Filtros } from "@/lib/central/central";
import { LEADS_DE_TESTE } from "@/lib/central/dados-ficticios";
import type { Conversa, EstadoCentral } from "@/lib/central/tipos";
import { useCentral, type Agir } from "./useCentral";
import { Avatar, Cabecalho, Estado } from "./partes";
import { PainelConversa } from "./PainelConversa";
import { PainelFicha } from "./PainelFicha";
import { Ajustes } from "./Ajustes";
import { Hoje } from "./Hoje";
import { Resultados } from "./Resultados";
import { Agentes } from "./agente/Agentes";
import type { LigacaoAgente } from "./agente/ligacao";
import type { PrepararAgentes } from "./agente/useAgentes";
import monograma from "./monograma.png";
import "./central.css";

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

type Aba = "hoje" | "conversas" | "funil" | "resultados" | "agentes" | "ajustes";
const ABAS = [["hoje", "Hoje", Sun], ["conversas", "Conversas", MessagesSquare], ["funil", "Funil", SquareKanban], ["resultados", "Resultados", ChartNoAxesColumn], ["agentes", "Agentes", Bot], ["ajustes", "Ajustes", Settings]] as const;

export default function CentralAtendimento({ preparar, prepararAgentes, ligacao }: { preparar?: (e: EstadoCentral) => EstadoCentral; prepararAgentes?: PrepararAgentes; ligacao?: LigacaoAgente }) {
  const { estado, agora, agir, recomecar } = useCentral(preparar);
  const [aba, setAba] = useState<Aba>("hoje");
  const [abertaId, setAbertaId] = useState<string | null>(null);
  const [fichaAberta, setFichaAberta] = useState(false);
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTRO);
  const [proximoLead, setProximoLead] = useState(0);
  const [simular, setSimular] = useState(false);
  const [aviso, setAviso] = useState("");
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(""), 5000); return () => clearTimeout(t); }, [aviso]);

  const celular = useCelular();
  const aberta = estado.conversas.find((c) => c.id === abertaId && podeVer(estado, c)) ?? null;
  const abrir = (id: string) => { setAba("conversas"); setAbertaId(id); setFichaAberta(false); agir({ tipo: "lida", id }); };
  const fazer = (f: () => void, texto: string) => () => { f(); setSimular(false); setAviso(texto); };
  const lead = LEADS_DE_TESTE[proximoLead % LEADS_DE_TESTE.length];

  const teste = <button type="button" className="ca-tag" aria-expanded={simular} onClick={() => setSimular(!simular)}>Teste<span>, dados inventados</span></button>;
  const classes = `${aberta ? " tem-conversa" : ""}${aberta && fichaAberta ? " tem-ficha" : ""}`;
  const paineis = aberta && (
    <>
      <PainelConversa key={`c-${aberta.id}`} estado={estado} conversa={aberta} agora={agora} agir={agir} voltar={() => setAbertaId(null)} verFicha={() => setFichaAberta(true)} />
      <PainelFicha key={`f-${aberta.id}`} estado={estado} conversa={aberta} agora={agora} agir={agir} voltar={() => setFichaAberta(false)} />
    </>
  );

  return (
    <div className="ca">
      <div className="ca-app">
        <nav className="ca-nav" aria-label="Partes da central">
          <img src={monograma} alt="" width="84" height="111" />
          {ABAS.map(([id, nome, Icone]) => (
            <button key={id} type="button" aria-current={aba === id ? "page" : undefined} onClick={() => { setAba(id); if (id !== "conversas") setAbertaId(null); }}><Icone size={22} strokeWidth={1.8} aria-hidden="true" />{nome}</button>
          ))}
          <Avatar nome={eu(estado).gestora ? `${eu(estado).nome} A` : eu(estado).nome} menor />
        </nav>
        <div className={`ca-corpo ${aba}`}>
          {aba === "hoje" && <Hoje estado={estado} agora={agora} abrir={abrir} teste={teste} />}
          {aba === "conversas" && (
            <div className={`ca-paineis${classes}`}>
              <Lista estado={estado} agora={agora} filtros={filtros} setFiltros={setFiltros} abertaId={abertaId} abrir={abrir} teste={teste} />
              {!paineis && <div className="ca-vazio"><MessagesSquare size={40} strokeWidth={1.4} aria-hidden="true" /><p>Escolha uma conversa</p><p>Quem está sem retorno aparece primeiro.</p></div>}
              {paineis && (celular ? createPortal(<div className={`ca ca-cheia${classes}`}>{paineis}</div>, document.body) : paineis)}
            </div>
          )}
          {aba === "funil" && <Funil estado={estado} agora={agora} agir={agir} abrir={abrir} teste={teste} />}
          {aba === "resultados" && <Resultados estado={estado} agora={agora} teste={teste} />}
          {aba === "agentes" && <div className="ca-tela"><Cabecalho titulo="Agentes">{teste}</Cabecalho>
            {eu(estado).gestora ? <Agentes estado={estado} agir={agir} ligacao={ligacao} preparar={prepararAgentes} /> : <div className="ca-vazio"><Bot size={40} strokeWidth={1.4} aria-hidden="true" /><p>Só a gestora configura as agentes.</p></div>}</div>}
          {aba === "ajustes" && <div className="ca-tela"><Cabecalho titulo="Ajustes">{teste}</Cabecalho>
            {eu(estado).gestora ? <Ajustes estado={estado} agir={agir} /> : <div className="ca-vazio"><Settings size={40} strokeWidth={1.4} aria-hidden="true" /><p>Só a gestora muda os ajustes.</p></div>}</div>}
        </div>
      </div>

      {simular && (
        <section className="ca-simular" aria-label="Simular">
          <header><h2>Simular</h2><button type="button" className="ca-ib" aria-label="Fechar" onClick={() => setSimular(false)}><X size={20} aria-hidden="true" /></button></header>
          <p>Pessoas e casos inventados. Nada é enviado.</p>
          <button type="button" onClick={fazer(() => { setProximoLead((n) => n + 1); agir({ tipo: "nova_conversa", ...lead }); setAbertaId(null); setFiltros(SEM_FILTRO); setAba((x) => (x === "conversas" ? x : "hoje")); }, `${lead.nome} acabou de escrever.`)}>Chegou lead novo</button>
          <button type="button" onClick={fazer(() => agir({ tipo: "adiantar", ms: 3_600_000 }), "O relógio do teste andou 1 hora.")}>Passar 1 hora</button>
          <button type="button" onClick={fazer(() => agir({ tipo: "adiantar", ms: 86_400_000 }), "O relógio do teste andou 1 dia.")}>Passar 1 dia</button>
          <button type="button" onClick={fazer(() => { recomecar(); setAbertaId(null); setAba("hoje"); setFiltros(SEM_FILTRO); setProximoLead(0); }, "O teste voltou para o começo.")}>Recomeçar o teste</button>
          <label className="ca-campo">Ver como
            <select id="ca-ver-como" value={estado.euId} onChange={(ev) => { agir({ tipo: "ver_como", pessoaId: ev.target.value }); setAbertaId(null); }}>
              {estado.pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.gestora ? ", gestora" : ""}</option>)}
            </select>
          </label>
        </section>
      )}
      <p role="status" className="ca-toast">{aviso}</p>
    </div>
  );
}

function Lista({ estado, agora, filtros, setFiltros, abertaId, abrir, teste }: {
  estado: EstadoCentral; agora: number; filtros: Filtros; setFiltros: (f: Filtros) => void; abertaId: string | null; abrir: (id: string) => void; teste: ReactNode;
}) {
  const [verEncerradas, setVerEncerradas] = useState(false);
  const [maisFiltros, setMaisFiltros] = useState(false);
  const [soSemRetorno, setSoSemRetorno] = useState(false);
  const mudar = (p: Partial<Filtros>) => setFiltros({ ...filtros, ...p });
  const grupos = useMemo(() => agrupar(estado, filtrar(estado, filtros), agora), [estado, filtros, agora]);
  const porSetor = (id: string) => filtrar(estado, { ...SEM_FILTRO, setorId: id }).filter((c) => !c.encerrada).length;
  const semRetorno = grupos.find((g) => g.situacao === "sem_retorno")?.conversas ?? [];
  const encerradas = grupos.find((g) => g.situacao === "encerrada")?.conversas ?? [];
  const abertas = soSemRetorno ? semRetorno : grupos.filter((g) => g.situacao !== "encerrada").flatMap((g) => g.conversas);
  const mostrarEncerradas = !soSemRetorno && (verEncerradas || !!filtros.busca);
  const comFiltro = !!(filtros.setorId || filtros.etiquetaId || filtros.teseId);
  const setores = estado.setores.filter((s) => eu(estado).gestora || eu(estado).setorIds.includes(s.id));
  const parte = soSemRetorno ? "sem" : filtros.minhas ? "minhas" : "todas";
  const linha = (c: Conversa) => <Item key={c.id} estado={estado} c={c} agora={agora} aberta={c.id === abertaId} abrir={abrir} />;
  return (
    <section className="ca-lista" aria-label="Lista de conversas">
      <Cabecalho titulo="Conversas">{teste}</Cabecalho>
      <div className="ca-busca">
        <label><Search size={18} aria-hidden="true" /><input id="ca-busca" type="search" placeholder="Buscar nome ou palavra" aria-label="Buscar" value={filtros.busca} onChange={(e) => mudar({ busca: e.target.value })} /></label>
        <button type="button" className={`ca-ib${comFiltro ? " ligado" : ""}`} aria-label="Filtros" aria-expanded={maisFiltros} onClick={() => setMaisFiltros(!maisFiltros)}><SlidersHorizontal size={20} aria-hidden="true" /></button>
      </div>
      {maisFiltros && <div className="ca-filtros">
        <select id="ca-filtro-setor" aria-label="Setor" value={filtros.setorId} onChange={(e) => mudar({ setorId: e.target.value })}>
          <option value="">Todos os setores</option>{setores.map((s) => <option key={s.id} value={s.id}>{s.nome} ({porSetor(s.id)})</option>)}
        </select>
        <select id="ca-filtro-tese" aria-label="Tese" value={filtros.teseId} onChange={(e) => mudar({ teseId: e.target.value })}>
          <option value="">Todas as teses</option>{estado.teses.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
        </select>
        <select id="ca-filtro-etiqueta" aria-label="Etiqueta" value={filtros.etiquetaId} onChange={(e) => mudar({ etiquetaId: e.target.value })}>
          <option value="">Todas as etiquetas</option>{estado.etiquetas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
        </select>
        {comFiltro && <button type="button" className="ca-link" onClick={() => setFiltros({ ...SEM_FILTRO, busca: filtros.busca, minhas: filtros.minhas })}>Limpar filtros</button>}
      </div>}
      <div className="ca-seg" role="group" aria-label="Mostrar">
        <button type="button" aria-pressed={parte === "todas"} onClick={() => { setSoSemRetorno(false); mudar({ minhas: false }); }}>Todas</button>
        <button type="button" aria-pressed={parte === "sem"} onClick={() => { setSoSemRetorno(true); mudar({ minhas: false }); }}>Sem retorno{semRetorno.length ? ` ${semRetorno.length}` : ""}</button>
        <button type="button" aria-pressed={parte === "minhas"} onClick={() => { setSoSemRetorno(false); mudar({ minhas: true }); }}>Minhas</button>
      </div>
      <div className="ca-rolagem">
        {abertas.map(linha)}
        {abertas.length === 0 && (!mostrarEncerradas || encerradas.length === 0) && <p className="ca-nada">{soSemRetorno ? "Ninguém está sem retorno." : "Nenhuma conversa aqui."}</p>}
        {mostrarEncerradas && encerradas.length > 0 && <h2 className="ca-sep">Encerradas</h2>}
        {mostrarEncerradas && encerradas.map(linha)}
        {!soSemRetorno && !mostrarEncerradas && encerradas.length > 0 && <button type="button" className="ca-link ca-mais" onClick={() => setVerEncerradas(true)}>Mostrar encerradas ({encerradas.length})</button>}
      </div>
    </section>
  );
}

function Item({ estado, c, agora, aberta, abrir }: { estado: EstadoCentral; c: Conversa; agora: number; aberta: boolean; abrir: (id: string) => void }) {
  const u = ultimaDeGente(c);
  const assunto = c.passagem ? `Passada para ${nomeSetor(estado, setorAtual(c))}, ninguém assumiu` : c.ficha ? "Cliente" : teseDa(estado, c)?.nome ?? "Assunto a descobrir";
  return (
    <button type="button" className="ca-item" aria-current={aberta ? "true" : undefined} onClick={() => abrir(c.id)}>
      <Avatar nome={c.nome} />
      <span className="ca-item-t">
        <span className="ca-l1"><strong>{c.nome}</strong>{u && <time>{horaCurta(u.em, agora)}</time>}</span>
        <span className="ca-l2"><span>{u ? `${u.de === "escritorio" ? "Você: " : ""}${u.texto}` : "Sem mensagens"}</span>{c.naoLidas > 0 && <i aria-label={`${c.naoLidas} não lidas`}>{c.naoLidas}</i>}</span>
        <Estado estado={estado} c={c} agora={agora} resto={assunto} />
      </span>
    </button>
  );
}

function Funil({ estado, agora, agir, abrir, teste }: { estado: EstadoCentral; agora: number; agir: Agir; abrir: (id: string) => void; teste: ReactNode }) {
  const lista = filtrar(estado, SEM_FILTRO);
  const de = (id: string) => lista.filter((c) => c.etapaId === id);
  const [vista, setVista] = useState(() => (estado.etapas.find((x) => de(x.id).length > 0) ?? estado.etapas[0]).id);
  return (
    <div className="ca-tela ca-larga">
      <Cabecalho titulo="Funil">{teste}</Cabecalho>
      <div className="ca-seg ca-so-celular" role="group" aria-label="Etapa">
        {estado.etapas.map((x) => <button key={x.id} type="button" aria-pressed={vista === x.id} onClick={(ev) => { setVista(x.id); ev.currentTarget.scrollIntoView?.({ inline: "center", block: "nearest" }); }}>{x.nome} {de(x.id).length}</button>)}
      </div>
      <div className="ca-funil">
        {estado.etapas.map((et) => {
          const cs = de(et.id);
          const soma = cs.reduce((t, c) => t + (c.proposta?.valor ?? c.ficha?.contrato?.valor ?? 0), 0);
          return (
            <section key={et.id} className={vista === et.id ? "vista" : undefined} aria-label={et.nome}>
              <h2>{et.nome} <span>{cs.length}</span>{soma > 0 && <small>{moeda(soma)}</small>}</h2>
              {cs.length === 0 && <p className="ca-nada">Ninguém nesta etapa.</p>}
              {cs.map((c) => (
                <article key={c.id} className={situacao(estado, c, agora)}>
                  <button type="button" className="ca-abre" onClick={() => abrir(c.id)}><Avatar nome={c.nome} menor /><span><strong>{c.nome}</strong><small>{c.ficha ? "Cliente" : teseDa(estado, c)?.nome ?? "Assunto a descobrir"}</small></span></button>
                  <p><Estado estado={estado} c={c} agora={agora} />{c.proposta && <b>{moeda(c.proposta.valor)}</b>}</p>
                  <select id={`ca-et-${c.id}`} aria-label={`Etapa de ${c.nome}`} value={c.etapaId} onChange={(e) => agir({ tipo: "etapa", id: c.id, etapaId: e.target.value })}>
                    {estado.etapas.map((x) => <option key={x.id} value={x.id}>{x.id === c.etapaId ? x.nome : `Mover para ${x.nome}`}</option>)}
                  </select>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
