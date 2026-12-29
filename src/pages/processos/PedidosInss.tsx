import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dataCurta } from "@/lib/prazos-forenses";
import { diasDesde, diasSemNovidade, faseDoTexto, FASES_INSS, textoDaFase, type AvisoInss, type FaseInss } from "@/lib/pedidos-inss";
import ItemFormDialog from "@/pages/controladoria/ItemFormDialog";
import { AvisoInssDialog } from "./AvisoInssDialog";

export interface PedidoInss {
  id: string;
  nb_inss: string | null;
  tipo_acao: string | null;
  fase_administrativa: string | null;
  data_der: string | null;
  criado_em: string;
  cliente_id: string;
  responsavel_id: string | null;
  clientes: { nome: string } | null;
}
interface ProximoPrazo { id: string; titulo: string; data: string }

type Parado = "todos" | "30" | "90";

/** Todos os pedidos administrativos em um lugar, com o que pede ação primeiro. */
export default function PedidosInss() {
  const { hasPermission } = useAuth();
  const podeEditar = hasPermission("processos", "editar");
  const podeCriarTarefa = hasPermission("controladoria", "criar");
  const [pedidos, setPedidos] = useState<PedidoInss[]>([]);
  const [ultimo, setUltimo] = useState<Map<string, string>>(new Map());
  const [prazos, setPrazos] = useState<Map<string, ProximoPrazo>>(new Map());
  const [estado, setEstado] = useState<"carregando" | "pronto" | "erro">("carregando");
  const [busca, setBusca] = useState("");
  const [parado, setParado] = useState<Parado>("todos");
  const [aviso, setAviso] = useState<{ pedido: PedidoInss; tipo: AvisoInss } | null>(null);
  const [pericia, setPericia] = useState<PedidoInss | null>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase
      .from("processos")
      .select("id, nb_inss, tipo_acao, fase_administrativa, data_der, criado_em, cliente_id, responsavel_id, clientes:cliente_id(nome)")
      .eq("tipo", "administrativo")
      .is("data_encerramento", null)
      .order("data_der", { ascending: true, nullsFirst: false });
    if (error) { setEstado("erro"); return; }
    const lista = (data ?? []) as unknown as PedidoInss[];
    const ids = lista.map((p) => p.id);
    const [andamentos, itens] = ids.length
      ? await Promise.all([
          supabase.from("andamentos").select("processo_id, data").in("processo_id", ids).order("data", { ascending: false }),
          supabase.from("controladoria_itens").select("id, titulo, processo_id, data_vencimento, data_prazo_judicial")
            .in("processo_id", ids).not("status", "in", "(concluido,cancelado)").order("data_vencimento"),
        ])
      : [{ data: [] }, { data: [] }];
    const novidades = new Map<string, string>();
    for (const a of (andamentos.data ?? []) as { processo_id: string; data: string }[]) {
      if (!novidades.has(a.processo_id)) novidades.set(a.processo_id, a.data);
    }
    const proximos = new Map<string, ProximoPrazo>();
    for (const i of (itens.data ?? []) as { id: string; titulo: string; processo_id: string; data_vencimento: string; data_prazo_judicial: string | null }[]) {
      if (!proximos.has(i.processo_id)) {
        proximos.set(i.processo_id, { id: i.id, titulo: i.titulo, data: (i.data_prazo_judicial ?? i.data_vencimento).slice(0, 10) });
      }
    }
    setUltimo(novidades);
    setPrazos(proximos);
    setPedidos(lista);
    setEstado("pronto");
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);

  const hoje = useMemo(() => new Date(), []);
  const linhas = useMemo(() => pedidos.map((p) => ({
    p,
    fase: faseDoTexto(p.fase_administrativa),
    esperando: diasDesde(p.data_der, hoje),
    semNovidade: diasSemNovidade([ultimo.get(p.id), p.data_der, p.criado_em], hoje),
  })), [pedidos, ultimo, hoje]);

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return linhas.filter(({ p, fase, semNovidade }) =>
      (!q || `${p.clientes?.nome ?? ""} ${p.nb_inss ?? ""} ${p.tipo_acao ?? ""}`.toLowerCase().includes(q)) &&
      (parado === "todos" || (fase !== "deferido" && (semNovidade ?? 0) >= Number(parado))));
  }, [linhas, busca, parado]);

  async function mudarFase(p: PedidoInss, fase: FaseInss) {
    const texto = textoDaFase(fase);
    const { data, error } = await supabase.from("processos").update({ fase_administrativa: texto || null }).eq("id", p.id).select("id");
    if (error || !data?.length) return toast.error("Não consegui mudar a situação. Tente de novo.");
    setPedidos((l) => l.map((x) => (x.id === p.id ? { ...x, fase_administrativa: texto || null } : x)));
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Pedidos no INSS" description="O que pede ação da equipe vem primeiro. A situação é anotada por vocês: o sistema não entra no Meu INSS.">
        <Button asChild variant="outline"><Link to="/processos/novo">Novo pedido</Link></Button>
      </PageHeader>

      {estado === "carregando" ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : estado === "erro" ? (
        <Card className="p-6 text-center space-y-3">
          <p className="text-sm">Não consegui carregar os pedidos. Isso não quer dizer que não há nenhum.</p>
          <Button variant="outline" onClick={() => { setEstado("carregando"); void carregar(); }}>Tentar de novo</Button>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9" aria-label="Buscar" placeholder="Cliente, benefício ou tese" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sem novidade há">
              {([["todos", "Todos"], ["30", "Parados há 30 dias"], ["90", "Parados há 90 dias"]] as [Parado, string][]).map(([id, rotulo]) => (
                <Button key={id} size="sm" variant={parado === id ? "default" : "outline"} aria-pressed={parado === id} onClick={() => setParado(id)}>{rotulo}</Button>
              ))}
            </div>
          </div>

          {visiveis.length === 0 && (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              {pedidos.length ? "Nenhum pedido com esse filtro." : "Nenhum pedido no INSS cadastrado. Cadastre como processo do tipo administrativo."}
            </Card>
          )}

          {FASES_INSS.map((f) => {
            const grupo = visiveis.filter((l) => l.fase === f.id);
            if (!grupo.length) return null;
            return (
              <section key={f.id} aria-label={f.titulo} className="space-y-2">
                <h2 className="text-sm font-semibold">{f.titulo} <span className="font-normal text-muted-foreground">({grupo.length})</span></h2>
                <Card className="divide-y divide-border">
                  {grupo.map(({ p, fase, esperando, semNovidade }) => {
                    const prazo = prazos.get(p.id);
                    return (
                      <div key={p.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
                        <div className="flex-1 min-w-0">
                          <Link to={`/processos/${p.id}`} className="font-medium hover:underline">{p.clientes?.nome ?? "Sem cliente"}</Link>
                          <p className="text-sm text-muted-foreground">
                            {[p.tipo_acao, p.nb_inss && `NB ${p.nb_inss}`, p.data_der && `pedido em ${dataCurta(p.data_der)}`].filter(Boolean).join(" · ") || "Sem dados do pedido"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {[
                              esperando !== null && fase !== "deferido" && `${esperando} dias desde o pedido`,
                              semNovidade !== null && `${semNovidade} sem novidade`,
                              fase === "sem_fase" && p.fase_administrativa && `anotado: ${p.fase_administrativa}`,
                            ].filter(Boolean).join(" · ")}
                          </p>
                          {prazo && (
                            <Link to={`/controladoria?item=${prazo.id}`} className="mt-1 inline-block text-xs font-medium underline">
                              Até {dataCurta(prazo.data)}: {prazo.titulo}
                            </Link>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {podeEditar && (
                            <Select value={fase} onValueChange={(v) => void mudarFase(p, v as FaseInss)}>
                              <SelectTrigger className="h-9 w-[180px]" aria-label={`Situação de ${p.clientes?.nome ?? "pedido"}`}><SelectValue /></SelectTrigger>
                              <SelectContent>{FASES_INSS.map((x) => <SelectItem key={x.id} value={x.id}>{x.titulo}</SelectItem>)}</SelectContent>
                            </Select>
                          )}
                          {podeCriarTarefa && fase !== "deferido" && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => setAviso({ pedido: p, tipo: "exigencia" })}>Exigência</Button>
                              <Button size="sm" variant="outline" onClick={() => setPericia(p)}>Perícia</Button>
                              <Button size="sm" variant="outline" onClick={() => setAviso({ pedido: p, tipo: "indeferimento" })}>Negado</Button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </Card>
              </section>
            );
          })}
        </>
      )}

      {aviso && (
        <AvisoInssDialog
          pedido={aviso.pedido}
          tipo={aviso.tipo}
          podeEditarPedido={podeEditar}
          onFechar={() => setAviso(null)}
          onSalvo={() => { setAviso(null); void carregar(); }}
        />
      )}
      <ItemFormDialog
        open={Boolean(pericia)}
        onOpenChange={(o) => { if (!o) setPericia(null); }}
        onSaved={() => { if (pericia && podeEditar) void mudarFase(pericia, "pericia"); void carregar(); }}
        prefill={pericia ? {
          tipo: "pericia", processoId: pericia.id, clienteId: pericia.cliente_id, prioridade: "alta",
          titulo: `Perícia no INSS · ${pericia.clientes?.nome ?? ""}`.trim(),
        } : undefined}
      />
    </div>
  );
}
