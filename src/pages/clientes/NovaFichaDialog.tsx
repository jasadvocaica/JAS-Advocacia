import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { criarFichaEmBranco } from "@/lib/atendimentos";

interface ClienteOpcao {
  id: string;
  nome: string;
  whatsapp: string | null;
}

/**
 * Nova ficha de atendimento numa tela só: procura o cliente pelo nome e já abre a ficha.
 * Se a pessoa ainda não é cliente, leva ao cadastro rápido e volta direto para a ficha.
 */
export default function NovaFichaDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [opcoes, setOpcoes] = useState<ClienteOpcao[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [criandoPara, setCriandoPara] = useState<string | null>(null);

  useEffect(() => {
    if (!open) { setBusca(""); setOpcoes([]); return; }
    const termo = busca.trim().replace(/[%_,]/g, "");
    if (termo.length < 2) { setOpcoes([]); return; }
    setBuscando(true);
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from("clientes")
        .select("id, nome, whatsapp")
        .ilike("nome", `%${termo}%`)
        .order("nome")
        .limit(8);
      setOpcoes((data ?? []) as ClienteOpcao[]);
      setBuscando(false);
    }, 300);
    return () => clearTimeout(t);
  }, [busca, open]);

  async function abrirFicha(clienteId: string) {
    setCriandoPara(clienteId);
    try {
      const fichaId = await criarFichaEmBranco(clienteId, user?.id);
      onOpenChange(false);
      navigate(`/atendimentos/${fichaId}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível abrir a ficha");
    } finally {
      setCriandoPara(null);
    }
  }

  const nomeDigitado = busca.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova ficha de atendimento</DialogTitle>
          <DialogDescription>Digite o nome de quem está sendo atendido.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            autoFocus
            className="pl-9"
            placeholder="Nome do cliente"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
        <div className="space-y-1 max-h-64 overflow-y-auto">
          {buscando && <Loader2 className="w-4 h-4 animate-spin mx-auto my-3 text-muted-foreground" />}
          {!buscando && opcoes.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={criandoPara !== null}
              onClick={() => abrirFicha(c.id)}
              className="w-full flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm hover:bg-muted/50 disabled:opacity-50"
            >
              <span className="font-medium truncate">{c.nome}</span>
              {criandoPara === c.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <span className="text-xs text-muted-foreground shrink-0">Abrir ficha</span>}
            </button>
          ))}
          {!buscando && nomeDigitado.length >= 2 && opcoes.length === 0 && (
            <p className="text-sm text-muted-foreground py-2">Nenhum cliente com esse nome.</p>
          )}
        </div>
        <Button
          variant="outline"
          className="gap-2"
          onClick={() => {
            onOpenChange(false);
            const q = new URLSearchParams({ depois: "atendimento" });
            if (nomeDigitado) q.set("nome", nomeDigitado);
            navigate(`/clientes/novo?${q.toString()}`);
          }}
        >
          <UserPlus className="w-4 h-4" /> É um cliente novo: cadastrar e abrir a ficha
        </Button>
      </DialogContent>
    </Dialog>
  );
}
