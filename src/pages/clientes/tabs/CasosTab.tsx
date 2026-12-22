import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/EmptyState";
import { toast } from "sonner";
import { ClipboardCheck, FolderKanban, Loader2, Plus } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useEquipeInterna } from "@/pages/controladoria/equipe";
import { CasoFormDialog } from "@/components/casos/CasoFormDialog";
import { CasoDetalheSheet } from "@/components/casos/CasoDetalheSheet";
import { CasosTabela } from "@/components/casos/CasosTabela";
import {
  CASO_SELECT, CasoJuridico, SITUACOES_MUTIRAO, SituacaoMutirao, db, mensagemErro, migracaoPendente,
  situacaoExigeObservacao, situacaoInfo,
} from "@/lib/casos";
import { cn } from "@/lib/utils";

/** Aba "Casos" da ficha do cliente: casos contratados + conferência do mutirão. */
export default function CasosTab({ clienteId, clienteNome }: { clienteId: string; clienteNome: string }) {
  const { isGestor, hasPermission } = useAuth();
  const { equipe } = useEquipeInterna();
  const nome = (id: string | null) => equipe.find((m) => m.id === id)?.nome ?? "—";
  const podeCriar = isGestor || hasPermission("clientes", "criar") || hasPermission("controladoria", "criar");

  const [casos, setCasos] = useState<CasoJuridico[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [indisponivel, setIndisponivel] = useState(false);
  const [novo, setNovo] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    const { data, error } = await db.from("casos_juridicos").select(CASO_SELECT).eq("cliente_id", clienteId).order("criado_em", { ascending: false });
    if (error) { setIndisponivel(migracaoPendente(error)); if (!migracaoPendente(error)) toast.error(mensagemErro(error)); }
    setCasos((data ?? []) as unknown as CasoJuridico[]);
    setCarregando(false);
  }, [clienteId]);
  useEffect(() => { carregar(); }, [carregar]);

  if (indisponivel) {
    return <Card className="p-6"><EmptyState icon={FolderKanban} title="Casos ainda não ativados" description="Os casos aparecem aqui assim que a gestão do escritório fizer a ativação." size="sm" /></Card>;
  }

  return (
    <div className="space-y-4">
      <ConferenciaMutirao clienteId={clienteId} />
      <Card>
        <div className="flex items-center justify-between p-4">
          <h3 className="font-semibold">Casos contratados</h3>
          {podeCriar && !indisponivel && <Button size="sm" onClick={() => setNovo(true)}><Plus className="w-4 h-4 mr-1" /> Novo caso</Button>}
        </div>
        {carregando ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : casos.length === 0 ? (
          <EmptyState icon={FolderKanban} size="sm" title="Nenhum caso registrado"
            description="Registre aqui cada serviço contratado que ainda precisa ser encaminhado." />
        ) : (
          <CasosTabela casos={casos} nomeResponsavel={nome} onAbrir={setAberto} mostrarCliente={false} />
        )}
      </Card>
      <CasoFormDialog open={novo} onOpenChange={setNovo} clienteInicial={{ id: clienteId, nome: clienteNome }} onSalvo={(id) => { carregar(); setAberto(id); }} />
      <CasoDetalheSheet casoId={aberto} onOpenChange={(v) => !v && setAberto(null)} onAlterado={carregar} />
    </div>
  );
}

function ConferenciaMutirao({ clienteId }: { clienteId: string }) {
  const { isGestor, hasPermission } = useAuth();
  const podeConferir = isGestor || hasPermission("clientes", "editar");
  const [situacao, setSituacao] = useState<SituacaoMutirao | null>(null);
  const [obsAtual, setObsAtual] = useState<string | null>(null);
  const [pedindoObs, setPedindoObs] = useState<SituacaoMutirao | null>(null);
  const [texto, setTexto] = useState("");

  const carregar = useCallback(async () => {
    const { data, error } = await db.from("mutirao_conferencias").select("situacao, observacao").eq("cliente_id", clienteId).maybeSingle();
    if (error) { setSituacao(null); return; }
    setSituacao(((data?.situacao as SituacaoMutirao) ?? "nao_conferido"));
    setObsAtual(data?.observacao ?? null);
  }, [clienteId]);
  useEffect(() => { carregar(); }, [carregar]);

  async function definir(s: SituacaoMutirao, observacao?: string) {
    if (situacaoExigeObservacao(s) && !observacao?.trim()) { setPedindoObs(s); setTexto(obsAtual ?? ""); return; }
    const { error } = await db.rpc("mutirao_definir_situacao", { _cliente_id: clienteId, _situacao: s, _observacao: observacao ?? null });
    if (error) { toast.error(mensagemErro(error)); return; }
    toast.success(`Conferência: ${situacaoInfo(s).l}`);
    setPedindoObs(null);
    carregar();
  }

  if (!situacao) return null;
  const info = situacaoInfo(situacao);
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <ClipboardCheck className="w-4 h-4 text-muted-foreground" />
        <span className="text-sm">Escritório em Dia:</span>
        <span className={cn("rounded px-2 py-0.5 text-xs font-medium", info.cls)}>{info.l}</span>
        {obsAtual && <span className="text-sm text-muted-foreground">— {obsAtual}</span>}
      </div>
      {podeConferir && (
        <div className="flex flex-wrap gap-2 mt-3">
          {SITUACOES_MUTIRAO.filter((s) => s.v !== situacao && s.v !== "nao_conferido").map((s) => (
            <Button key={s.v} size="sm" variant="outline" onClick={() => definir(s.v)}>{s.l}</Button>
          ))}
        </div>
      )}
      {pedindoObs && (
        <div className="mt-3 space-y-2">
          <Textarea rows={2} placeholder="Descreva a pendência ou a decisão necessária" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" disabled={!texto.trim()} onClick={() => definir(pedindoObs, texto)}>Salvar</Button>
            <Button size="sm" variant="ghost" onClick={() => setPedindoObs(null)}>Cancelar</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
