import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatCpfCnpj } from "@/lib/format";
import { Loader2, X } from "lucide-react";

interface Opcao { id: string; nome: string; cpf_cnpj: string | null }

/** Busca de cliente por nome ou CPF/CNPJ, com debounce e limite de resultados. */
export function ClientePicker({
  value, nomeInicial, onChange, disabled, invalid,
}: {
  value: string;
  nomeInicial?: string;
  onChange: (id: string, nome: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const [termo, setTermo] = useState("");
  const [opcoes, setOpcoes] = useState<Opcao[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [nomeSel, setNomeSel] = useState(nomeInicial ?? "");

  useEffect(() => { setNomeSel(nomeInicial ?? ""); }, [nomeInicial]);

  useEffect(() => {
    const t = termo.trim();
    if (t.length < 2) { setOpcoes([]); return; }
    let cancel = false;
    const h = setTimeout(async () => {
      setCarregando(true);
      const digitos = t.replace(/\D/g, "");
      let q = supabase.from("clientes").select("id, nome, cpf_cnpj").order("nome").limit(10);
      q = digitos.length >= 3 && digitos.length === t.replace(/[.\-/\s]/g, "").length
        ? q.ilike("cpf_cnpj", `%${digitos}%`)
        : q.ilike("nome", `%${t}%`);
      const { data } = await q;
      if (!cancel) { setOpcoes((data ?? []) as Opcao[]); setCarregando(false); }
    }, 250);
    return () => { cancel = true; clearTimeout(h); };
  }, [termo]);

  if (value && nomeSel) {
    return (
      <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
        <span className="flex-1 truncate font-medium">{nomeSel}</span>
        {!disabled && (
          <Button type="button" size="sm" variant="ghost" aria-label="Trocar cliente" onClick={() => { onChange("", ""); setNomeSel(""); }}>
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <Input
        placeholder="Digite nome ou CPF/CNPJ do cliente"
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        aria-invalid={invalid}
        disabled={disabled}
      />
      {carregando && <Loader2 className="w-4 h-4 animate-spin absolute right-3 top-3 text-muted-foreground" />}
      {opcoes.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-md max-h-64 overflow-auto" role="listbox">
          {opcoes.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-sm hover:bg-accent"
                onClick={() => { onChange(o.id, o.nome); setNomeSel(o.nome); setTermo(""); setOpcoes([]); }}
              >
                <span className="font-medium">{o.nome}</span>
                {o.cpf_cnpj && <span className="ml-2 text-muted-foreground">{formatCpfCnpj(o.cpf_cnpj)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {termo.trim().length >= 2 && !carregando && opcoes.length === 0 && (
        <p className="text-xs text-muted-foreground mt-1">Nenhum cliente encontrado. Cadastre-o primeiro em Clientes.</p>
      )}
    </div>
  );
}
