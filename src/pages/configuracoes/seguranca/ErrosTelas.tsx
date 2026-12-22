import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface ErroTela {
  id: string;
  criado_em: string;
  rota: string;
  mensagem: string;
  stack: string | null;
  component_stack: string | null;
}

/**
 * Lista os últimos erros que apareceram nas telas ("Algo deu errado nesta
 * página"), gravados pela telemetria em `ui_error_logs`. Só gestores leem
 * essa tabela (RLS). Serve para descobrir a causa sem precisar abrir o
 * console do navegador.
 */
export function ErrosTelas() {
  const [erros, setErros] = useState<ErroTela[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [falha, setFalha] = useState<string | null>(null);

  async function carregar() {
    setCarregando(true);
    const desde = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("ui_error_logs")
      .select("id,criado_em,rota,mensagem,stack,component_stack")
      .eq("tipo", "ui")
      .gte("criado_em", desde)
      .order("criado_em", { ascending: false })
      .limit(30);
    setFalha(error ? error.message : null);
    setErros((data as ErroTela[] | null) ?? []);
    setCarregando(false);
  }

  useEffect(() => {
    carregar();
  }, []);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Erros nas telas (últimos 7 dias)</CardTitle>
        <Button variant="ghost" size="sm" onClick={carregar} disabled={carregando} aria-label="Atualizar erros">
          <RefreshCw className={`h-4 w-4 ${carregando ? "animate-spin" : ""}`} />
        </Button>
      </CardHeader>
      <CardContent>
        {falha ? (
          <p className="text-sm text-muted-foreground">Não foi possível carregar: {falha}</p>
        ) : erros.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {carregando ? "Carregando…" : "Nenhuma tela deu erro nos últimos 7 dias."}
          </p>
        ) : (
          <ul className="space-y-2">
            {erros.map((e) => (
              <li key={e.id} className="rounded-md border p-2 text-xs">
                <details>
                  <summary className="cursor-pointer">
                    <span className="text-muted-foreground">
                      {format(new Date(e.criado_em), "dd/MM HH:mm", { locale: ptBR })}
                    </span>{" "}
                    <span className="font-medium">{e.rota}</span>
                    <span className="block break-words">{e.mensagem}</span>
                  </summary>
                  <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[10px] text-muted-foreground">
                    {[e.stack, e.component_stack].filter(Boolean).join("\n\n") || "Sem detalhes técnicos."}
                  </pre>
                </details>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
