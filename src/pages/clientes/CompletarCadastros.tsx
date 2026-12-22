import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, Check, ExternalLink, Folder, Loader2, SkipForward, PartyPopper } from "lucide-react";
import { toast } from "sonner";
import { formatCpfCnpj, formatPhone, onlyDigits } from "@/lib/format";
import { isValidCpfCnpj } from "@/lib/cpf";
import { faltasNoCadastro, montarAtualizacaoCadastro, type CamposParaCompletar } from "@/lib/cadastro-incompleto";
import { linkBuscaPastaDrive } from "@/lib/pasta-drive";

interface ClienteIncompleto {
  id: string;
  nome: string;
  tipo_pessoa: string | null;
  cpf_cnpj: string | null;
  whatsapp: string | null;
  telefones: string[] | null;
  nascimento: string | null;
  status: string | null;
  ativo: boolean;
}

/**
 * Mostra um cliente ativo por vez, só com o que falta no cadastro (CPF/CNPJ, telefone
 * ou nascimento). Quem estiver usando preenche o que tiver em mãos e passa para o próximo.
 */
export default function CompletarCadastros() {
  const [fila, setFila] = useState<ClienteIncompleto[]>([]);
  const [totalInicial, setTotalInicial] = useState(0);
  const [indice, setIndice] = useState(0);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [campos, setCampos] = useState<CamposParaCompletar>({});
  const [erros, setErros] = useState<Partial<Record<keyof CamposParaCompletar, string>>>({});
  const [docDuplicado, setDocDuplicado] = useState<{ id: string; nome: string } | null>(null);
  const [concluidos, setConcluidos] = useState(0);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("id, nome, tipo_pessoa, cpf_cnpj, whatsapp, telefones, nascimento, status, ativo")
        .order("nome");
      if (error) toast.error("Erro ao carregar clientes");
      const ativos = ((data ?? []) as ClienteIncompleto[]).filter((c) => (c.status ?? (c.ativo ? "ativo" : "inativo")) === "ativo");
      const incompletos = ativos.filter((c) => faltasNoCadastro(c).length > 0);
      setFila(incompletos);
      setTotalInicial(incompletos.length);
      setLoading(false);
    })();
  }, []);

  const atual = fila[indice];
  const faltas = useMemo(() => (atual ? faltasNoCadastro(atual) : []), [atual]);
  const isPJ = atual?.tipo_pessoa === "juridica";

  // Limpa o que foi digitado ao trocar de cliente
  useEffect(() => {
    setCampos({});
    setErros({});
    setDocDuplicado(null);
  }, [atual?.id]);

  // Avisa se o CPF/CNPJ digitado já está em outro cliente
  useEffect(() => {
    const doc = onlyDigits(campos.cpf_cnpj ?? "");
    if (!atual || doc.length < 11) { setDocDuplicado(null); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc("clientes_por_documento", { _doc: doc });
      const outro = ((data ?? []) as Array<{ id: string; nome: string }>).find((c) => c.id !== atual.id);
      setDocDuplicado(outro ?? null);
    }, 400);
    return () => clearTimeout(t);
  }, [campos.cpf_cnpj, atual]);

  const proximo = () => setIndice((i) => i + 1);

  const salvar = async () => {
    if (!atual) return;
    const { payload, erros: novosErros } = montarAtualizacaoCadastro(campos, atual, isValidCpfCnpj);
    if (docDuplicado) novosErros.cpf_cnpj = "Este documento já está em outro cliente";
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;
    if (Object.keys(payload).length === 0) {
      toast.info("Nada preenchido", { description: "Use Pular para deixar este cliente para depois." });
      return;
    }
    setSalvando(true);
    const { error } = await supabase.from("clientes").update(payload).eq("id", atual.id);
    setSalvando(false);
    if (error) {
      toast.error("Não foi possível salvar", { description: error.message });
      return;
    }
    const atualizado = { ...atual, ...payload };
    setFila((f) => f.map((c) => (c.id === atual.id ? atualizado : c)));
    if (faltasNoCadastro(atualizado).length === 0) setConcluidos((n) => n + 1);
    toast.success(`${atual.nome} atualizado`);
    proximo();
  };

  if (loading) {
    return <div className="py-20 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" /></div>;
  }

  const terminou = !atual;
  const pasta = atual ? linkBuscaPastaDrive(atual.nome) : null;

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        title="Completar cadastros"
        description={totalInicial > 0
          ? `${totalInicial} cliente(s) ativo(s) com CPF/CNPJ, telefone ou nascimento faltando`
          : "Todos os clientes ativos estão com o cadastro básico completo"}
      >
        <Button variant="ghost" asChild>
          <Link to="/clientes"><ArrowLeft className="w-4 h-4" /> Voltar</Link>
        </Button>
      </PageHeader>

      {totalInicial > 0 && (
        <div className="space-y-1">
          <Progress value={Math.min(100, (Math.min(indice, totalInicial) / totalInicial) * 100)} />
          <p className="text-xs text-muted-foreground">
            {terminou ? `Você passou por todos os ${totalInicial}` : `Cliente ${indice + 1} de ${totalInicial}`}
            {concluidos > 0 && ` · ${concluidos} completo(s) agora`}
          </p>
        </div>
      )}

      {terminou ? (
        <Card className="p-8 text-center space-y-3">
          <PartyPopper className="w-10 h-10 mx-auto text-gold" />
          <p className="font-medium">
            {totalInicial === 0 ? "Nada para completar." : "Fim da lista."}
          </p>
          {totalInicial > 0 && (
            <p className="text-sm text-muted-foreground">
              Os clientes que você pulou continuam no filtro "Ver cadastros incompletos" da lista de clientes.
            </p>
          )}
          <Button asChild variant="outline"><Link to="/clientes">Ir para a lista de clientes</Link></Button>
        </Card>
      ) : (
        <Card className="p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-lg font-semibold break-words">{atual.nome}</p>
              <p className="text-xs text-muted-foreground">Falta: {faltas.join(", ")}</p>
            </div>
            <div className="flex gap-2">
              {pasta && (
                <Button variant="outline" size="sm" asChild>
                  <a href={pasta} target="_blank" rel="noopener noreferrer"><Folder className="w-4 h-4" /> Pasta no Drive</a>
                </Button>
              )}
              <Button variant="outline" size="sm" asChild>
                <a href={`/clientes/${atual.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="w-4 h-4" /> Ficha</a>
              </Button>
            </div>
          </div>

          {faltas.includes("CPF/CNPJ") && (
            <div className="space-y-1.5">
              <Label htmlFor="completar-doc">{isPJ ? "CNPJ" : "CPF"}</Label>
              <Input
                id="completar-doc"
                inputMode="numeric"
                value={formatCpfCnpj(campos.cpf_cnpj ?? "")}
                onChange={(e) => { setCampos((c) => ({ ...c, cpf_cnpj: e.target.value })); setErros((x) => ({ ...x, cpf_cnpj: undefined })); }}
                aria-invalid={Boolean(erros.cpf_cnpj || docDuplicado)}
                className={erros.cpf_cnpj || docDuplicado ? "border-destructive" : undefined}
              />
              {docDuplicado && (
                <p className="text-xs text-destructive">
                  Este documento já está no cadastro de {docDuplicado.nome}.{" "}
                  <a href={`/clientes/${docDuplicado.id}`} target="_blank" rel="noreferrer" className="underline">Abrir</a>
                </p>
              )}
              {erros.cpf_cnpj && !docDuplicado && <p className="text-xs text-destructive">{erros.cpf_cnpj}</p>}
            </div>
          )}

          {faltas.includes("Telefone") && (
            <div className="space-y-1.5">
              <Label htmlFor="completar-fone">WhatsApp</Label>
              <Input
                id="completar-fone"
                inputMode="tel"
                placeholder="(00) 00000-0000"
                value={formatPhone(campos.whatsapp ?? "")}
                onChange={(e) => { setCampos((c) => ({ ...c, whatsapp: e.target.value })); setErros((x) => ({ ...x, whatsapp: undefined })); }}
                aria-invalid={Boolean(erros.whatsapp)}
                className={erros.whatsapp ? "border-destructive" : undefined}
              />
              {erros.whatsapp && <p className="text-xs text-destructive">{erros.whatsapp}</p>}
            </div>
          )}

          {faltas.includes("Nascimento") && !isPJ && (
            <div className="space-y-1.5">
              <Label htmlFor="completar-nasc">Data de nascimento</Label>
              <Input
                id="completar-nasc"
                type="date"
                value={campos.nascimento ?? ""}
                onChange={(e) => { setCampos((c) => ({ ...c, nascimento: e.target.value })); setErros((x) => ({ ...x, nascimento: undefined })); }}
                aria-invalid={Boolean(erros.nascimento)}
                className={erros.nascimento ? "border-destructive" : undefined}
              />
              {erros.nascimento && <p className="text-xs text-destructive">{erros.nascimento}</p>}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t">
            <Button variant="ghost" onClick={proximo} disabled={salvando}>
              <SkipForward className="w-4 h-4" /> Pular
            </Button>
            <Button variant="gold" onClick={salvar} disabled={salvando}>
              {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Salvar e próximo
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
