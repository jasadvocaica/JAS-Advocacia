import { AlertTriangle } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dataCurta, type Foro, type MarcoInicial, type ResultadoPrazo } from "@/lib/prazos-forenses";
import { calendario2027, nomeDoForo, RAMO_LABELS, TRIBUNAIS, tribunal, type Ramo } from "@/lib/tribunais";

interface Props {
  foro: Foro;
  onForo: (f: Foro) => void;
  /** O tribunal veio do número do processo, e não da escolha da pessoa. */
  foroDoNumero?: boolean;
  comarca?: string | null;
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
  foro, onForo, foroDoNumero, comarca, marco, onMarco, correNoRecesso, onCorreNoRecesso, diasUteis, contagem, dataEscolhida,
}: Props) {
  const judicial = foro !== "inss";
  const t = tribunal(foro);
  const situacao = calendario2027(foro)?.situacao;
  const temCidade = t && ["estadual", "federal", "trabalho"].includes(t.ramo);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="prazo-foro">Onde o prazo corre</Label>
          <Select value={foro} onValueChange={(v) => onForo(v as Foro)}>
            <SelectTrigger id="prazo-foro"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="inss">{nomeDoForo("inss")}</SelectItem>
              {(Object.keys(RAMO_LABELS) as Ramo[]).map((ramo) => (
                <SelectGroup key={ramo}>
                  <SelectLabel>{RAMO_LABELS[ramo]}</SelectLabel>
                  {TRIBUNAIS.filter((x) => x.ramo === ramo).map((x) => <SelectItem key={x.id} value={x.id}>{nomeDoForo(x.id)}</SelectItem>)}
                </SelectGroup>
              ))}
              <SelectItem value="outro">{nomeDoForo("outro")}</SelectItem>
            </SelectContent>
          </Select>
          {foroDoNumero && t && (
            <p className="text-xs text-muted-foreground">
              Lido do número do processo. Se o recurso já está no STJ, no STF ou no TST, troque aqui.
            </p>
          )}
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
          {diasUteis && t && contagem.dataFinal.startsWith("2027") && situacao && situacao !== "sem_calendario" && (
            <p className="text-xs text-muted-foreground">
              {situacao === "ato"
                ? "Usei o calendário de 2027 divulgado pelo tribunal."
                : situacao === "resumo"
                  ? "Ainda falta comparar o calendário de 2027 com o texto do tribunal. Dia que não está em lei virou aviso e não estendeu o prazo."
                  : "O calendário de 2027 deste tribunal só foi visto em notícia. Dia que não está em lei virou aviso e não estendeu o prazo."}
            </p>
          )}
          {diasUteis && temCidade && !comarca && (
            <p className="text-xs text-muted-foreground">Sem a comarca no cadastro do processo, não consigo avisar de feriado da cidade.</p>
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
