import { useCallback, useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatBRL } from "@/lib/format";
import { nomeDaTese, resumoPorTese, type ContratoTese, type PagamentoTese, type ParcelaTese, type RepasseTese } from "@/lib/teses";

interface Dados { contratos: ContratoTese[]; pagamentos: PagamentoTese[]; repasses: RepasseTese[]; parcelas: ParcelaTese[] }

/** Lê a tabela inteira em páginas: o banco devolve no máximo mil linhas por vez, e um total cortado engana. */
async function tudo<T>(ler: (de: number, ate: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const r: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await ler(de, de + 999);
    if (error) throw error;
    const l = (data ?? []) as T[];
    r.push(...l);
    if (l.length < 1000) return r;
  }
}

/** Contratos, recebido e tempo até receber, por tese. */
export default function RendimentoPorTese() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [ano, setAno] = useState("todos");

  const carregar = useCallback(async () => {
    setFalhou(false);
    try {
      const [contratos, pagamentos, repasses, parcelas] = await Promise.all([
        tudo<ContratoTese>((a, b) => supabase.from("honorarios_contratos")
          .select("id, data_assinatura, criado_em, status, processo:processo_id(tipo_acao, area_direito)").neq("status", "cancelado").order("id").range(a, b)),
        tudo<PagamentoTese>((a, b) => supabase.from("honorarios_pagamentos").select("contrato_id, valor_recebido, data_pagamento").order("id").range(a, b)),
        tudo<RepasseTese>((a, b) => supabase.from("honorarios_repasses").select("contrato_id, valor_repasse, status").order("id").range(a, b)),
        tudo<ParcelaTese>((a, b) => supabase.from("honorarios_parcelas").select("contrato_id, valor, status, data_vencimento").order("id").range(a, b)),
      ]);
      setDados({ contratos, pagamentos, repasses, parcelas });
    } catch {
      setFalhou(true);
    }
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);

  const anoDo = (c: ContratoTese) => (c.data_assinatura ?? c.criado_em).slice(0, 4);
  const anos = useMemo(() => [...new Set((dados?.contratos ?? []).map(anoDo))].sort().reverse(), [dados]);
  const linhas = useMemo(() => dados
    ? resumoPorTese(dados.contratos.filter((c) => ano === "todos" || anoDo(c) === ano), dados.pagamentos, dados.repasses, dados.parcelas, format(new Date(), "yyyy-MM-dd"))
    : [], [dados, ano]);
  const semTese = linhas.find((l) => l.tese === "sem_tese")?.contratos ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Quanto rende cada tese" description="O que fica no escritório já desconta a parte do parceiro. Não desconta custas nem salários.">
        <Select value={ano} onValueChange={setAno}>
          <SelectTrigger className="w-[200px]" aria-label="Ano do contrato"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Contratos de todos os anos</SelectItem>
            {anos.map((a) => <SelectItem key={a} value={a}>Contratos de {a}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button asChild variant="outline"><Link to="/financeiro">Voltar ao financeiro</Link></Button>
      </PageHeader>

      {falhou ? (
        <Card className="p-6 text-center space-y-3">
          <p className="text-sm">Não consegui somar os valores agora.</p>
          <Button variant="outline" onClick={() => void carregar()}>Tentar de novo</Button>
        </Card>
      ) : !dados ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : linhas.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Ainda não há contratos lançados no financeiro. Esta tela se monta sozinha quando eles entrarem.</Card>
      ) : (
        <>
          {semTese > 0 && (
            <p className="text-sm text-muted-foreground">
              {semTese === 1 ? "1 contrato está" : `${semTese} contratos estão`} sem processo ou sem tipo de ação, e aparece{semTese === 1 ? "" : "m"} como "Sem tese anotada".
            </p>
          )}
          <Card className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tese</TableHead>
                  <TableHead className="text-right">Contratos</TableHead>
                  <TableHead className="text-right">Recebido</TableHead>
                  <TableHead className="text-right">Parceiro</TableHead>
                  <TableHead className="text-right">Fica no escritório</TableHead>
                  <TableHead className="text-right">Por contrato</TableHead>
                  <TableHead className="text-right">A receber</TableHead>
                  <TableHead className="text-right">Dias até o 1º pagamento</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((l) => (
                  <TableRow key={l.tese}>
                    <TableCell className="font-medium">{nomeDaTese(l.tese)}</TableCell>
                    <TableCell className="text-right tabular-nums">{l.contratos}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatBRL(l.recebido)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatBRL(l.repasses)}</TableCell>
                    <TableCell className="text-right tabular-nums font-semibold">{formatBRL(l.fica)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatBRL(l.porContrato)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatBRL(l.aReceber)}
                      {l.atrasado > 0 && <span className="block text-xs text-destructive">{formatBRL(l.atrasado)} atrasado</span>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{l.diasAteReceber ?? "sem pagamento"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
