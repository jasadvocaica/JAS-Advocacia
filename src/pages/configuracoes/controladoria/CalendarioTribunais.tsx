import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Landmark, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { dataCurta, diasAConferir, diasParadosDoForo } from "@/lib/prazos-forenses";
import { calendario2027, nomeDoForo, TRIBUNAIS, type CalendarioTribunal, type Tribunal } from "@/lib/tribunais";

const ANO = 2027;
const SITUACAO: Record<CalendarioTribunal["situacao"], { rotulo: string; texto: string }> = {
  ato: { rotulo: "Conferido", texto: "Comparei os dias, um por um, com o texto no site do tribunal." },
  resumo: { rotulo: "Falta comparar", texto: "Achei o calendário, mas não consegui abrir o texto para comparar os dias. Só entram na conta os dias que estão em lei." },
  noticia: { rotulo: "Só em notícia", texto: "Não consegui abrir o ato. Só entram na conta os dias que estão em lei." },
  sem_calendario: { rotulo: "Falta o calendário", texto: "O tribunal ainda não divulgou, ou a página não abriu. Só entram na conta os dias previstos em lei." },
};
const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const comCalendario = TRIBUNAIS.filter((t) => calendario2027(t.id));
const ehDiaDeSemana = (iso: string) => ![0, 6].includes(new Date(`${iso}T12:00:00`).getDay());

interface Conferido { data: string; uf: string | null }

/** Calendário de cada tribunal: o que entra na conta, o que falta conferir e onde conferir. */
export function CalendarioTribunais({ versao = 0, onMudou }: { versao?: number; onMudou?: () => void }) {
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<string | null>(null);
  const [conferidos, setConferidos] = useState<Conferido[]>([]);
  const [salvando, setSalvando] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const { data } = await supabase.from("feriados").select("data, uf").eq("tipo", "estadual");
    setConferidos((data ?? []) as Conferido[]);
  }, []);
  useEffect(() => { void carregar(); }, [carregar, versao]);

  const lista = useMemo(() => {
    const termo = semAcento(busca.trim());
    return comCalendario.filter((t) => !termo || semAcento(`${nomeDoForo(t.id)} ${t.ufs.join(" ")}`).includes(termo));
  }, [busca]);
  const lidos = comCalendario.filter((t) => calendario2027(t.id)?.situacao === "ato").length;

  async function conferir(t: Tribunal, dia: { data: string; motivo: string }) {
    if (!confirm(`Você viu no ato que o ${t.sigla} não tem expediente o dia inteiro em ${dataCurta(dia.data)}? A partir daqui esse dia estende o prazo nesse tribunal.`)) return;
    setSalvando(`${t.id}${dia.data}`);
    const { error } = await supabase.from("feriados").insert({
      data: dia.data, descricao: `${dia.motivo} (${t.sigla})`, tipo: "estadual", uf: t.sigla.toUpperCase(), cidade: null,
    });
    setSalvando(null);
    if (error) return toast.error("Não consegui salvar. Só a gestora pode confirmar.");
    toast.success("Dia confirmado. Ele já entra na conta.");
    void carregar();
    onMudou?.();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Landmark className="w-5 h-5 text-gold" />Calendário de {ANO} dos tribunais</CardTitle>
        <CardDescription>
          {lidos} de {comCalendario.length} calendários foram conferidos em 29/12/2026. Dia que falta conferir nunca estende o prazo. Quando você
          vir no ato que o tribunal para, toque em Conferi.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="relative sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" aria-label="Buscar tribunal" placeholder="Estado ou sigla" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        {!lista.length && <p className="text-sm text-muted-foreground">Nenhum tribunal com esse nome.</p>}
        <ul className="divide-y divide-border">
          {lista.map((t) => {
            const cal = calendario2027(t.id)!;
            const abertoAqui = aberto === t.id;
            return (
              <li key={t.id} className="py-2">
                <button type="button" className="flex w-full items-center gap-2 py-1 text-left text-sm" aria-expanded={abertoAqui} onClick={() => setAberto(abertoAqui ? null : t.id)}>
                  {abertoAqui ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                  <span className="flex-1 min-w-0">{nomeDoForo(t.id)}</span>
                  <Badge variant={cal.situacao === "ato" ? "secondary" : "outline"} className="shrink-0">{SITUACAO[cal.situacao].rotulo}</Badge>
                </button>
                {abertoAqui && <Detalhe t={t} cal={cal} conferidos={conferidos} salvando={salvando} onConferir={conferir} />}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function Detalhe({ t, cal, conferidos, salvando, onConferir }: {
  t: Tribunal;
  cal: CalendarioTribunal;
  conferidos: Conferido[];
  salvando: string | null;
  onConferir: (t: Tribunal, dia: { data: string; motivo: string }) => void;
}) {
  const doTribunal = new Set(
    conferidos.filter((c) => c.uf === t.sigla.toUpperCase() || (t.ufs.length === 1 && (c.uf ?? "MT") === t.ufs[0])).map((c) => c.data.slice(0, 10)),
  );
  const parados = new Map(diasParadosDoForo(t.id, ANO).filter((d) => ehDiaDeSemana(d.data)).map((d) => [d.data, d.motivo]));
  const falta = diasAConferir(t.id, ANO).filter((d) => !parados.has(d.data) && ehDiaDeSemana(d.data)).sort((a, b) => a.data.localeCompare(b.data));
  const dias = [...parados].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="space-y-3 pb-2 pl-6 text-sm">
      <p className="text-xs text-muted-foreground">
        {SITUACAO[cal.situacao].texto}{cal.ato && ` ${cal.ato}.`}
        {cal.fonte && <> <a href={cal.fonte} target="_blank" rel="noreferrer" className="underline">Abrir a fonte</a></>}
      </p>
      <div>
        <p className="font-medium">Entram na conta</p>
        <p className="text-xs text-muted-foreground">{dias.map(([d, m]) => `${d.slice(8)}/${d.slice(5, 7)} ${m}`).join(" · ")}</p>
      </div>
      {falta.length > 0 && (
        <div>
          <p className="font-medium">Falta conferir</p>
          <ul>
            {falta.map((d) => (
              <li key={d.data} className="flex items-center gap-2 py-1">
                <span className="flex-1 min-w-0">{dataCurta(d.data)}, {d.motivo}</span>
                {doTribunal.has(d.data)
                  ? <span className="text-xs text-muted-foreground">Conferido</span>
                  : <Button size="sm" variant="outline" disabled={salvando === `${t.id}${d.data}`} onClick={() => onConferir(t, d)}>Conferi</Button>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
