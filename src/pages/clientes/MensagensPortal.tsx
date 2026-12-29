import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { agruparConversas, type MensagemPortal } from "@/lib/mensagens-portal";
import { EVENTO_MENSAGENS_PORTAL } from "@/hooks/useMensagensPortalNaoLidas";

const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** O que os clientes escrevem no portal, com resposta ali mesmo. */
export default function MensagensPortal() {
  const { user } = useAuth();
  const [msgs, setMsgs] = useState<MensagemPortal[]>([]);
  const [estado, setEstado] = useState<"carregando" | "pronto" | "erro">("carregando");
  const [aberta, setAberta] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from("cliente_portal_mensagens")
      .select("id, cliente_id, processo_id, remetente_tipo, texto, lida, criado_em, clientes:cliente_id(nome)")
      .order("criado_em", { ascending: false }).limit(1000);
    if (error) { setEstado((e) => (e === "pronto" ? e : "erro")); return; }
    setMsgs((data ?? []) as unknown as MensagemPortal[]);
    setEstado("pronto");
  }, []);
  useEffect(() => {
    void carregar();
    const t = setInterval(() => { if (!document.hidden) void carregar(); }, 60_000);
    return () => clearInterval(t);
  }, [carregar]);

  const conversas = useMemo(() => agruparConversas(msgs), [msgs]);
  const atual = conversas.find((c) => c.clienteId === aberta) ?? null;
  const esperando = conversas.filter((c) => c.esperando).length;

  useEffect(() => { fim.current?.scrollIntoView?.({ block: "nearest" }); }, [aberta, atual?.mensagens.length]);

  async function abrir(clienteId: string) {
    setAberta(clienteId);
    setTexto("");
    const c = conversas.find((x) => x.clienteId === clienteId);
    if (!c?.naoLidas) return;
    const ids = c.mensagens.filter((m) => m.remetente_tipo === "cliente" && !m.lida).map((m) => m.id);
    const { error } = await supabase.from("cliente_portal_mensagens").update({ lida: true, lida_em: new Date().toISOString() }).in("id", ids);
    if (error) return;
    setMsgs((l) => l.map((m) => (ids.includes(m.id) ? { ...m, lida: true } : m)));
    window.dispatchEvent(new Event(EVENTO_MENSAGENS_PORTAL));
  }

  async function responder() {
    const t = texto.trim();
    if (!t || !atual || !user) return;
    setEnviando(true);
    // Sem processo ligado: a resposta aparece só para o cliente, nunca para o parceiro do processo.
    const { error } = await supabase.from("cliente_portal_mensagens")
      .insert({ cliente_id: atual.clienteId, remetente_tipo: "escritorio", remetente_id: user.id, texto: t });
    setEnviando(false);
    if (error) return toast.error("A resposta não foi enviada. O texto continua aqui para tentar de novo.");
    setTexto("");
    void carregar();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mensagens do portal"
        description={estado !== "pronto" ? "O que os clientes escrevem no portal."
          : esperando === 0 ? "Ninguém espera resposta." : esperando === 1 ? "1 cliente espera resposta." : `${esperando} clientes esperam resposta.`}
      />
      {estado === "carregando" ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : estado === "erro" ? (
        <Card className="p-6 text-center space-y-3">
          <p className="text-sm">Não consegui carregar as mensagens. Pode haver cliente esperando.</p>
          <Button variant="outline" onClick={() => { setEstado("carregando"); void carregar(); }}>Tentar de novo</Button>
        </Card>
      ) : conversas.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Nenhum cliente escreveu pelo portal ainda.</Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Card className={cn("divide-y divide-border overflow-hidden self-start", atual && "hidden lg:block")}>
            {conversas.map((c) => (
              <button key={c.clienteId} type="button" onClick={() => void abrir(c.clienteId)} aria-current={c.clienteId === aberta}
                className={cn("block w-full p-3 text-left hover:bg-muted/50", c.clienteId === aberta && "bg-muted")}>
                <span className="flex items-baseline gap-2">
                  <span className={cn("flex-1 truncate text-sm", c.naoLidas > 0 ? "font-semibold" : "font-medium")}>{c.nome}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{quando(c.ultima.criado_em)}</span>
                </span>
                <span className="block truncate text-sm text-muted-foreground">{!c.esperando && "Você: "}{c.ultima.texto}</span>
                {c.esperando && <span className="text-xs font-medium">{c.naoLidas > 0 ? `${c.naoLidas} sem abrir` : "espera resposta"}</span>}
              </button>
            ))}
          </Card>

          {atual ? (
            <Card className="flex min-h-[60vh] flex-col">
              <div className="flex items-center gap-2 border-b border-border p-3">
                <Button size="icon" variant="ghost" className="lg:hidden" aria-label="Voltar para a lista" onClick={() => setAberta(null)}><ArrowLeft className="w-4 h-4" /></Button>
                <h2 className="flex-1 truncate font-medium">{atual.nome}</h2>
                <Button asChild size="sm" variant="outline"><Link to={`/clientes/${atual.clienteId}`}>Abrir ficha</Link></Button>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto p-4" aria-live="polite">
                {atual.mensagens.map((m) => (
                  <div key={m.id} className={cn("flex", m.remetente_tipo !== "cliente" && "justify-end")}>
                    <div className={cn("max-w-[80%] rounded-lg px-3 py-2 text-sm", m.remetente_tipo === "cliente" ? "bg-muted" : "bg-primary/10")}>
                      <p className="whitespace-pre-wrap break-words">{m.texto}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{m.remetente_tipo === "cliente" ? atual.nome.split(" ")[0] : "Escritório"}, {quando(m.criado_em)}</p>
                    </div>
                  </div>
                ))}
                <div ref={fim} />
              </div>
              <div className="flex items-end gap-2 border-t border-border p-3">
                <Textarea aria-label="Resposta" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva a resposta. O cliente vê no portal." />
                <Button onClick={responder} disabled={enviando || !texto.trim()}>
                  {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}Enviar
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="hidden min-h-[40vh] items-center justify-center p-8 text-sm text-muted-foreground lg:flex">Escolha uma conversa.</Card>
          )}
        </div>
      )}
    </div>
  );
}
