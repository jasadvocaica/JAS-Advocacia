import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AlertCircle, Copy, Loader2, MapPin, MessageCircle, Plus, Search, Video } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { formatCNJ } from "@/lib/format";
import { whatsappLinkComTexto } from "@/lib/whatsapp-mensagens";
import {
  faltasDoEvento, grupoDoEvento, GRUPOS_EVENTO, horaDoEvento, textoLembrete, type EventoJuridico, type TipoEvento,
} from "@/lib/eventos-juridicos";
import { TIPO_ICON, TIPO_LABELS } from "./types";
import ItemFormDialog from "./ItemFormDialog";

const FILTROS: { id: "todos" | TipoEvento; label: string }[] = [
  { id: "todos", label: "Tudo" },
  { id: "audiencia", label: "Audiências" },
  { id: "pericia", label: "Perícias" },
  { id: "conciliacao", label: "Conciliações" },
  { id: "reuniao", label: "Reuniões" },
];

const um = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

/** Audiências, perícias, conciliações e reuniões em uma lista só, na ordem em que acontecem. */
export default function AudienciasPericias() {
  const { hasPermission } = useAuth();
  const podeCriar = hasPermission("controladoria", "criar");
  const podeEditar = hasPermission("controladoria", "editar");
  const [eventos, setEventos] = useState<EventoJuridico[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);
  const [filtro, setFiltro] = useState<"todos" | TipoEvento>("todos");
  const [busca, setBusca] = useState("");
  const [criando, setCriando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    const { data, error } = await supabase
      .from("controladoria_itens")
      .select("id, titulo, tipo, status, data_vencimento, local, link_virtual, vara, o_que_levar, cliente_confirmado, responsavel_id, cliente:clientes(id, nome, whatsapp), processo:processos(id, numero_cnj), responsavel:profiles!responsavel_id(id, nome)")
      .in("tipo", ["audiencia", "pericia", "conciliacao", "reuniao"])
      .not("status", "in", "(concluido,cancelado)")
      .order("data_vencimento");
    setCarregando(false);
    setFalhou(Boolean(error));
    if (error) return;
    setEventos(((data ?? []) as unknown as EventoJuridico[]).map((e) => ({
      ...e, cliente: um(e.cliente), processo: um(e.processo), responsavel: um(e.responsavel),
    })));
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return eventos.filter((e) =>
      (filtro === "todos" || e.tipo === filtro) &&
      (!q || `${e.titulo} ${e.cliente?.nome ?? ""} ${e.processo?.numero_cnj ?? ""} ${e.local ?? ""}`.toLowerCase().includes(q)));
  }, [eventos, filtro, busca]);

  const agora = new Date();

  async function confirmar(e: EventoJuridico, valor: boolean) {
    setEventos((l) => l.map((x) => (x.id === e.id ? { ...x, cliente_confirmado: valor } : x)));
    const { data, error } = await supabase.from("controladoria_itens")
      .update({ cliente_confirmado: valor }).eq("id", e.id).select("id");
    if (error || !data?.length) {
      toast.error("Não consegui salvar a confirmação. Tente de novo.");
      void carregar();
    }
  }

  async function copiar(e: EventoJuridico) {
    try {
      await navigator.clipboard.writeText(textoLembrete(e));
      toast.success("Lembrete copiado");
    } catch {
      toast.error("Não consegui copiar o lembrete.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Audiências e perícias" description="Tudo que tem dia e hora marcados, com o que falta para cada um.">
        {podeCriar && <Button onClick={() => setCriando(true)}><Plus className="w-4 h-4 mr-2" />Marcar</Button>}
      </PageHeader>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo">
          {FILTROS.map((f) => (
            <Button key={f.id} size="sm" variant={filtro === f.id ? "default" : "outline"} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>
              {f.label}
            </Button>
          ))}
        </div>
        <div className="relative flex-1 sm:max-w-xs sm:ml-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" aria-label="Buscar" placeholder="Cliente, processo ou local" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
      </div>

      {carregando ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : falhou ? (
        <Card className="p-6 text-center space-y-3">
          <p className="text-sm">Não consegui carregar a lista. Isso não quer dizer que ela está vazia.</p>
          <Button variant="outline" onClick={() => void carregar()}>Tentar de novo</Button>
        </Card>
      ) : visiveis.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          {eventos.length ? "Nada com esse filtro." : "Nenhuma audiência ou perícia marcada."}
        </Card>
      ) : (
        GRUPOS_EVENTO.map((g) => {
          const lista = visiveis.filter((e) => grupoDoEvento(e.data_vencimento, agora) === g.id);
          if (!lista.length) return null;
          return (
            <section key={g.id} aria-label={g.titulo} className="space-y-2">
              <h2 className="text-sm font-semibold">{g.titulo} <span className="text-muted-foreground font-normal">({lista.length})</span></h2>
              {lista.map((e) => (
                <Evento key={e.id} evento={e} passou={g.id === "sem_resultado"} podeEditar={podeEditar} onConfirmar={confirmar} onCopiar={copiar} />
              ))}
            </section>
          );
        })
      )}

      <ItemFormDialog
        open={criando}
        onOpenChange={setCriando}
        onSaved={() => void carregar()}
        prefill={{ tipo: filtro === "todos" ? "audiencia" : filtro }}
      />
    </div>
  );
}

function Evento({ evento: e, passou, podeEditar, onConfirmar, onCopiar }: {
  evento: EventoJuridico;
  passou: boolean;
  podeEditar: boolean;
  onConfirmar: (e: EventoJuridico, v: boolean) => void;
  onCopiar: (e: EventoJuridico) => void;
}) {
  const Icone = TIPO_ICON[e.tipo];
  const hora = horaDoEvento(e.data_vencimento);
  const faltas = passou ? [] : faltasDoEvento(e);
  const zap = whatsappLinkComTexto(e.cliente?.whatsapp, textoLembrete(e));
  return (
    <Card className="p-4 flex flex-col gap-3 sm:flex-row">
      <div className="sm:w-28 shrink-0">
        <p className="text-sm font-semibold capitalize">{format(new Date(e.data_vencimento), "EEE, dd/MM", { locale: ptBR })}</p>
        <p className={hora ? "text-lg font-semibold tabular-nums" : "text-xs text-muted-foreground"}>{hora ?? "horário a confirmar"}</p>
      </div>
      <div className="flex-1 min-w-0 space-y-1.5">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icone className="w-3.5 h-3.5" />{TIPO_LABELS[e.tipo]}</p>
        <Link to={`/controladoria?item=${e.id}`} className="block font-medium hover:underline break-words">{e.titulo}</Link>
        <p className="text-sm text-muted-foreground break-words">
          {e.cliente ? <Link to={`/clientes/${e.cliente.id}`} className="hover:underline">{e.cliente.nome}</Link> : "Sem cliente ligado"}
          {e.processo?.numero_cnj && <> · <Link to={`/processos/${e.processo.id}`} className="hover:underline">{formatCNJ(e.processo.numero_cnj)}</Link></>}
          {e.responsavel && <> · com {e.responsavel.nome.split(" ")[0]}</>}
        </p>
        {e.local && <p className="flex items-start gap-1.5 text-sm"><MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />{e.local}</p>}
        {e.link_virtual && /^https?:\/\//i.test(e.link_virtual) && (
          <a href={e.link_virtual} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm underline">
            <Video className="w-3.5 h-3.5" />Abrir a sala
          </a>
        )}
        {e.o_que_levar && <p className="text-sm whitespace-pre-line"><strong>Levar:</strong> {e.o_que_levar}</p>}
        {faltas.length > 0 && (
          <p className="flex items-start gap-1.5 text-xs font-medium"><AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-warning" />Falta: {faltas.join(", ")}.</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-stretch sm:w-44 shrink-0">
        {passou ? (
          <Button asChild size="sm" variant="outline"><Link to={`/controladoria?item=${e.id}`}>Registrar resultado</Link></Button>
        ) : (
          <>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={Boolean(e.cliente_confirmado)} disabled={!podeEditar} onCheckedChange={(v) => onConfirmar(e, v === true)} />
              Cliente confirmou
            </label>
            <Button size="sm" variant="outline" onClick={() => onCopiar(e)}><Copy className="w-3.5 h-3.5 mr-1.5" />Copiar lembrete</Button>
            {zap && (
              <Button asChild size="sm" variant="outline">
                <a href={zap} target="_blank" rel="noreferrer"><MessageCircle className="w-3.5 h-3.5 mr-1.5" />Abrir no WhatsApp</a>
              </Button>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
