import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CasoJuridico, ROTULO_ALERTA, alertasDoCaso, rotuloEtapa, rotuloMotivo, rotuloOrigem } from "@/lib/casos";

export function CasosTabela({
  casos, nomeResponsavel, onAbrir, mostrarCliente = true,
}: {
  casos: CasoJuridico[];
  nomeResponsavel: (id: string | null) => string;
  onAbrir: (id: string) => void;
  mostrarCliente?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {mostrarCliente && <TableHead>Cliente</TableHead>}
            <TableHead>Caso</TableHead>
            <TableHead>Etapa</TableHead>
            <TableHead>Pendência</TableHead>
            <TableHead>Próxima providência</TableHead>
            <TableHead>Acompanhar</TableHead>
            <TableHead>Responsável</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {casos.map((c) => {
            const alertas = alertasDoCaso(c);
            const vencido = alertas.includes("acompanhamento_vencido") || alertas.includes("prazo_interno_vencido");
            return (
              <TableRow key={c.id} className="cursor-pointer" onClick={() => onAbrir(c.id)}>
                {mostrarCliente && <TableCell className="font-medium">{c.clientes?.nome ?? "—"}</TableCell>}
                <TableCell>
                  <div>{c.titulo}</div>
                  <div className="text-xs text-muted-foreground">{c.area} · {c.tipo_acao}</div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {alertas.filter((a) => a !== "acompanhamento_vencido" && a !== "acompanhamento_hoje").map((a) => (
                      <Badge key={a} variant="destructive" className="text-[10px] px-1.5 py-0">{ROTULO_ALERTA[a]}</Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell><Badge variant="secondary">{rotuloEtapa(c.etapa)}</Badge></TableCell>
                <TableCell className="text-sm">
                  {c.motivo_pendencia ? (
                    <>
                      <div>{rotuloMotivo(c.motivo_pendencia)}</div>
                      <div className="text-xs text-muted-foreground">{rotuloOrigem(c.pendencia_origem)}</div>
                    </>
                  ) : <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="max-w-[260px] text-sm">{c.proxima_providencia ?? "—"}</TableCell>
                <TableCell className={cn("whitespace-nowrap text-sm", vencido && "text-destructive font-semibold")}>
                  {formatDate(c.data_acompanhamento)}
                </TableCell>
                <TableCell className="text-sm">{nomeResponsavel(c.responsavel_id)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
