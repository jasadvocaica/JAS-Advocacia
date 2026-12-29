import { useCallback, useEffect, useState } from "react";
import { CalendarPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dataCurta } from "@/lib/prazos-forenses";

type TipoFeriado = "municipal" | "estadual" | "escritorio";
interface Feriado { id: string; data: string; descricao: string; tipo: string; cidade: string | null }

const TIPOS: Record<TipoFeriado, string> = {
  municipal: "Feriado da cidade",
  estadual: "Feriado ou suspensão em Mato Grosso",
  escritorio: "Dia sem trabalho no escritório",
};

/** Feriados que a gestora cadastra. O municipal só vale para processo daquela comarca. */
export function FeriadosLocais() {
  const [lista, setLista] = useState<Feriado[]>([]);
  const [falhou, setFalhou] = useState(false);
  const [data, setData] = useState("");
  const [descricao, setDescricao] = useState("");
  const [tipo, setTipo] = useState<TipoFeriado>("municipal");
  const [cidade, setCidade] = useState("");
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    const { data: linhas, error } = await supabase.from("feriados")
      .select("id, data, descricao, tipo, cidade").neq("tipo", "nacional").order("data");
    setFalhou(Boolean(error));
    if (!error) setLista((linhas ?? []) as Feriado[]);
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);

  async function incluir() {
    if (!data || !descricao.trim()) return toast.error("Informe a data e o nome do feriado.");
    if (tipo === "municipal" && !cidade.trim()) return toast.error("Informe a cidade.");
    setSalvando(true);
    const { error } = await supabase.from("feriados").insert({
      data, descricao: descricao.trim(), tipo, uf: tipo === "escritorio" ? null : "MT", cidade: tipo === "municipal" ? cidade.trim() : null,
    });
    setSalvando(false);
    if (error) return toast.error(error.code === "23505" ? "Esse feriado já está na lista." : "Não consegui salvar. Só a gestora pode incluir.");
    setDescricao(""); setData("");
    toast.success("Feriado incluído");
    void carregar();
  }

  async function remover(f: Feriado) {
    if (!confirm(`Tirar ${f.descricao} (${dataCurta(f.data)}) da lista?`)) return;
    const { data: apagados, error } = await supabase.from("feriados").delete().eq("id", f.id).select("id");
    if (error || !apagados?.length) return toast.error("Não consegui tirar. Só a gestora pode mudar a lista.");
    void carregar();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><CalendarPlus className="w-5 h-5 text-gold" />Feriados locais e suspensões</CardTitle>
        <CardDescription>
          Entram na contagem de prazos. O feriado da cidade só vale para processos daquela comarca, e o dia sem trabalho no escritório nunca estende prazo do tribunal.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5"><Label htmlFor="fer-data">Data</Label><Input id="fer-data" type="date" value={data} onChange={(e) => setData(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="fer-nome">Nome</Label><Input id="fer-nome" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: aniversário da cidade" /></div>
          <div className="space-y-1.5">
            <Label htmlFor="fer-tipo">Vale para</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as TipoFeriado)}>
              <SelectTrigger id="fer-tipo"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(TIPOS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {tipo === "municipal" && (
            <div className="space-y-1.5"><Label htmlFor="fer-cidade">Cidade da comarca</Label><Input id="fer-cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Ex.: Primavera do Leste" /></div>
          )}
        </div>
        <Button size="sm" onClick={incluir} disabled={salvando}>Incluir</Button>
        {falhou && <p className="text-sm text-destructive">Não consegui carregar a lista.</p>}
        {!falhou && !lista.length && <p className="text-sm text-muted-foreground">Nenhum feriado local cadastrado.</p>}
        <ul className="divide-y divide-border">
          {lista.map((f) => (
            <li key={f.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="tabular-nums">{dataCurta(f.data)}</span>
              <span className="flex-1">{f.descricao}<span className="text-muted-foreground"> · {f.cidade ?? TIPOS[f.tipo as TipoFeriado] ?? f.tipo}</span></span>
              <Button size="icon" variant="ghost" aria-label={`Tirar ${f.descricao}`} onClick={() => void remover(f)}><Trash2 className="w-4 h-4" /></Button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
