import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Loader2, BellOff, Check, Trash2, ExternalLink, Bell, Eraser } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { CATEGORIAS_NOTIFICACAO, categoriaDaNotificacao, type CategoriaNotificacao } from "@/lib/categorias-notificacao";

interface Notificacao {
  id: string;
  tipo: string;
  titulo: string;
  descricao: string | null;
  link: string | null;
  lida: boolean;
  criado_em: string;
}

function agruparPorData(items: Notificacao[]) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const ontem = new Date(hoje); ontem.setDate(ontem.getDate() - 1);
  const semana = new Date(hoje); semana.setDate(semana.getDate() - 7);

  const grupos: Record<string, Notificacao[]> = { Hoje: [], Ontem: [], "Esta semana": [], "Mais antigas": [] };
  for (const n of items) {
    const d = new Date(n.criado_em);
    if (d >= hoje) grupos["Hoje"].push(n);
    else if (d >= ontem) grupos["Ontem"].push(n);
    else if (d >= semana) grupos["Esta semana"].push(n);
    else grupos["Mais antigas"].push(n);
  }
  return grupos;
}

export default function Notificacoes() {
  const { user } = useAuth();
  const [items, setItems] = useState<Notificacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoria, setCategoria] = useState<CategoriaNotificacao | "todas">("todas");
  const [soNaoLidas, setSoNaoLidas] = useState(false);
  const [limparAberto, setLimparAberto] = useState(false);
  const [limpando, setLimpando] = useState(false);

  const carregar = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("notificacoes")
      .select("*")
      .eq("user_id", user.id)
      .order("criado_em", { ascending: false })
      .limit(200);
    setItems(data ?? []);
    setLoading(false);
  };

  useEffect(() => { carregar(); }, [user?.id]);

  const marcarLida = async (n: Notificacao) => {
    if (n.lida) return;
    await supabase.from("notificacoes").update({ lida: true, lida_em: new Date().toISOString() }).eq("id", n.id);
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, lida: true } : x)));
  };

  const lerTodas = async () => {
    if (!user) return;
    await supabase
      .from("notificacoes")
      .update({ lida: true, lida_em: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("lida", false);
    toast.success("Todas marcadas como lidas");
    carregar();
  };

  // Apaga só as notificações já lidas há mais de 30 dias, depois de confirmar.
  const limparLidasAntigas = async () => {
    if (!user) return;
    setLimpando(true);
    const limite = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { error, count } = await supabase
      .from("notificacoes")
      .delete({ count: "exact" })
      .eq("user_id", user.id)
      .eq("lida", true)
      .lt("criado_em", limite);
    setLimpando(false);
    setLimparAberto(false);
    if (error) {
      toast.error("Não foi possível limpar", { description: error.message });
      return;
    }
    toast.success(count ? `${count} notificação(ões) antiga(s) apagada(s)` : "Nenhuma notificação lida com mais de 30 dias");
    carregar();
  };

  const excluir = async (id: string) => {
    await supabase.from("notificacoes").delete().eq("id", id);
    setItems((prev) => prev.filter((x) => x.id !== id));
  };

  const naoLidas = items.filter((x) => !x.lida).length;

  // Quantas notificações (respeitando "só não lidas") há em cada assunto
  const contagem = useMemo(() => {
    const c: Record<string, number> = {};
    for (const n of items) {
      if (soNaoLidas && n.lida) continue;
      const cat = categoriaDaNotificacao(n);
      c[cat] = (c[cat] ?? 0) + 1;
    }
    return c;
  }, [items, soNaoLidas]);

  const visiveis = useMemo(() => items.filter((n) => {
    if (soNaoLidas && n.lida) return false;
    if (categoria !== "todas" && categoriaDaNotificacao(n) !== categoria) return false;
    return true;
  }), [items, soNaoLidas, categoria]);

  const grupos = agruparPorData(visiveis);
  const totalFiltro = soNaoLidas ? naoLidas : items.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notificações"
        description={naoLidas > 0 ? `${naoLidas} não lida${naoLidas > 1 ? "s" : ""}` : "Tudo em dia"}
      >
        {naoLidas > 0 && (
          <Button variant="outline" onClick={lerTodas}>
            <Check className="w-4 h-4 mr-2" /> Marcar todas como lidas
          </Button>
        )}
        <Button variant="ghost" onClick={() => setLimparAberto(true)} title="Apaga as notificações lidas há mais de 30 dias">
          <Eraser className="w-4 h-4 mr-2" /> Limpar lidas antigas
        </Button>
      </PageHeader>

      <AlertDialog open={limparAberto} onOpenChange={(o) => !limpando && setLimparAberto(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Limpar notificações antigas?</AlertDialogTitle>
            <AlertDialogDescription>
              Vamos apagar só as notificações que você já leu há mais de 30 dias. As não lidas e as recentes continuam aqui.
              Isso não pode ser desfeito.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={limpando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={limpando}
              onClick={(e) => { e.preventDefault(); void limparLidasAntigas(); }}
            >
              {limpando ? <Loader2 className="w-4 h-4 animate-spin" /> : "Apagar lidas antigas"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {loading ? (
        <div className="py-16 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div>
      ) : items.length === 0 ? (
        <div className="py-20 text-center">
          <BellOff className="w-12 h-12 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground">Nenhuma notificação por aqui.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar notificações">
            <Button
              size="sm"
              variant={categoria === "todas" ? "default" : "outline"}
              className="h-8"
              aria-pressed={categoria === "todas"}
              onClick={() => setCategoria("todas")}
            >
              Todas <span className="ml-1.5 tabular-nums opacity-70">{totalFiltro}</span>
            </Button>
            {CATEGORIAS_NOTIFICACAO.filter((c) => (contagem[c.v] ?? 0) > 0 || categoria === c.v).map((c) => (
              <Button
                key={c.v}
                size="sm"
                variant={categoria === c.v ? "default" : "outline"}
                className="h-8"
                aria-pressed={categoria === c.v}
                onClick={() => setCategoria(c.v)}
              >
                {c.l} <span className="ml-1.5 tabular-nums opacity-70">{contagem[c.v] ?? 0}</span>
              </Button>
            ))}
            <Button
              size="sm"
              variant={soNaoLidas ? "default" : "ghost"}
              className="h-8"
              aria-pressed={soNaoLidas}
              onClick={() => setSoNaoLidas((v) => !v)}
            >
              Só não lidas
            </Button>
          </div>
          {visiveis.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma notificação neste filtro.</p>
          )}
          {Object.entries(grupos).map(([titulo, lista]) => lista.length > 0 && (
            <div key={titulo}>
              <h3 className="text-xs uppercase tracking-widest text-muted-foreground font-semibold mb-2 px-1">{titulo}</h3>
              <div className="rounded-lg border bg-card divide-y">
                {lista.map((n) => (
                  <div key={n.id} className={cn(
                    "flex items-start gap-3 p-4 transition-colors",
                    !n.lida && "bg-primary/5"
                  )}>
                    <div className={cn(
                      "mt-0.5 w-9 h-9 rounded-full flex items-center justify-center shrink-0",
                      n.lida ? "bg-muted" : "bg-primary text-primary-foreground"
                    )}>
                      <Bell className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium leading-tight">{n.titulo}</p>
                          {n.descricao && <p className="text-sm text-muted-foreground mt-0.5">{n.descricao}</p>}
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(n.criado_em).toLocaleString("pt-BR")}
                          </p>
                        </div>
                        {!n.lida && <span className="w-2 h-2 rounded-full bg-primary mt-2 shrink-0" aria-label="Não lida" />}
                      </div>
                      <div className="flex gap-2 mt-2">
                        {n.link && (
                          <Button asChild variant="outline" size="sm" onClick={() => marcarLida(n)}>
                            <Link to={n.link}><ExternalLink className="w-3 h-3 mr-1.5" />Abrir</Link>
                          </Button>
                        )}
                        {!n.lida && (
                          <Button variant="ghost" size="sm" onClick={() => marcarLida(n)}>
                            <Check className="w-3 h-3 mr-1.5" /> Marcar lida
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => excluir(n.id)} className="text-destructive">
                          <Trash2 className="w-3 h-3 mr-1.5" /> Excluir
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
