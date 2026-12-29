import { AlertTriangle } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dataCurta, FORO_LABELS, type Foro, type MarcoInicial, type ResultadoPrazo } from "@/lib/prazos-forenses";

interface Props {
  foro: Foro;
  onForo: (f: Foro) => void;
  marco: MarcoInicial;
  onMarco: (m: MarcoInicial) => void;
  correNoRecesso: boolean;
  onCorreNoRecesso: (v: boolean) => void;
  diasUteis: boolean;
  contagem: ResultadoPrazo | null;
  /** Data-limite que está no formulário, para avisar quando for diferente da sugestão. */
  dataEscolhida: string | null;
}

/** Onde o prazo corre, de que data ele parte e como o sistema chegou na sugestão. */
export function RegrasPrazo({
  foro, onForo, marco, onMarco, correNoRecesso, onCorreNoRecesso, diasUteis, contagem, dataEscolhida,
}: Props) {
  const judicial = foro !== "inss";
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="prazo-foro">Onde o prazo corre</Label>
          <Select value={foro} onValueChange={(v) => onForo(v as Foro)}>
            <SelectTrigger id="prazo-foro"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(FORO_LABELS) as Foro[]).map((f) => <SelectItem key={f} value={f}>{FORO_LABELS[f]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {judicial && (
          <div className="space-y-1.5">
            <Label htmlFor="prazo-marco">A data da intimação é</Label>
            <Select value={marco} onValueChange={(v) => onMarco(v as MarcoInicial)}>
              <SelectTrigger id="prazo-marco"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ciencia">Da publicação ou da ciência</SelectItem>
                <SelectItem value="disponibilizacao">Da disponibilização no Diário</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {judicial && diasUteis && (
        <label className="flex items-start gap-3 cursor-pointer">
          <Checkbox checked={correNoRecesso} onCheckedChange={(v) => onCorreNoRecesso(v === true)} className="mt-0.5" />
          <span className="text-sm">
            Este prazo corre no recesso
            <span className="block text-xs text-muted-foreground">Só para urgência, réu preso, alimentos e os outros casos da lei.</span>
          </span>
        </label>
      )}

      {contagem && (
        <div className="rounded-md border border-border bg-background p-3 space-y-2 text-sm" aria-live="polite">
          <p>
            Sugestão: <strong>{dataCurta(contagem.dataFinal)}</strong>. A conta começa em {dataCurta(contagem.primeiroDia)}.
          </p>
          {(contagem.passouPeloRecesso || contagem.pulados.length > 0) && (
            <ul className="text-xs text-muted-foreground space-y-0.5">
              {contagem.passouPeloRecesso && <li>Recesso de 20/12 a 20/01: não contei.</li>}
              {contagem.pulados.map((p) => <li key={p.data}>{dataCurta(p.data)}, {p.motivo}: não contei.</li>)}
            </ul>
          )}
          {contagem.avisos.map((a) => (
            <p key={a} className="flex items-start gap-1.5 text-xs text-foreground">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-warning" />{a}
            </p>
          ))}
          {dataEscolhida && dataEscolhida !== contagem.dataFinal && (
            <p className="flex items-start gap-1.5 text-xs font-medium text-destructive">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              O prazo judicial abaixo está em {dataCurta(dataEscolhida)}, diferente da sugestão. Confira qual vale.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
