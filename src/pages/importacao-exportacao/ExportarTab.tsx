import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calculator, FileSpreadsheet, Users, Settings2, Database, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { baixarCsv, montarCsv } from "@/lib/exportar-csv";
import { formatCNJ, formatCpfCnpj, formatDate, formatPhone } from "@/lib/format";
import { AREA_LABEL } from "@/lib/catalogo-servicos";

const hoje = () => new Date().toISOString().slice(0, 10);

/**
 * Aba "Exportar" do hub. As listas de processos e de clientes já saem em planilha
 * (CSV que o Excel abre direto). As demais saídas ainda dependem de uma rotina no servidor.
 */
export function ExportarTab() {
  const { isGestor } = useAuth();
  const [gerando, setGerando] = useState<string | null>(null);

  async function exportarProcessos() {
    setGerando("processos");
    const { data, error } = await supabase
      .from("processos")
      .select("numero_cnj, nb_inss, tipo, area_direito, tipo_acao, status, tribunal_sigla, vara, comarca, valor_causa, data_distribuicao, clientes:cliente_id(nome)")
      .order("criado_em", { ascending: false });
    setGerando(null);
    if (error) {
      toast.error("Não foi possível exportar os processos", { description: error.message });
      return;
    }
    type P = NonNullable<typeof data>[number];
    const umSo = (v: unknown) => (Array.isArray(v) ? v[0] : v) as { nome?: string } | null;
    const csv = montarCsv<P>(data ?? [], [
      { titulo: "Número do processo", valor: (p) => (p.numero_cnj ? formatCNJ(p.numero_cnj) : "") },
      { titulo: "NB INSS", valor: (p) => p.nb_inss },
      { titulo: "Cliente", valor: (p) => umSo(p.clientes)?.nome },
      { titulo: "Área", valor: (p) => (p.area_direito ? AREA_LABEL[p.area_direito] ?? p.area_direito : "") },
      { titulo: "Ação", valor: (p) => p.tipo_acao },
      { titulo: "Tipo", valor: (p) => (p.tipo === "administrativo" ? "Administrativo" : "Judicial") },
      { titulo: "Situação", valor: (p) => p.status },
      { titulo: "Tribunal", valor: (p) => p.tribunal_sigla },
      { titulo: "Vara", valor: (p) => p.vara },
      { titulo: "Comarca", valor: (p) => p.comarca },
      { titulo: "Valor da causa", valor: (p) => (p.valor_causa != null ? String(p.valor_causa).replace(".", ",") : "") },
      { titulo: "Distribuição", valor: (p) => (p.data_distribuicao ? formatDate(p.data_distribuicao) : "") },
    ]);
    baixarCsv(`processos-${hoje()}.csv`, csv);
    toast.success(`${data?.length ?? 0} processo(s) exportado(s)`);
  }

  async function exportarClientes(completa: boolean) {
    setGerando(completa ? "clientes-completa" : "clientes");
    const { data, error } = await supabase
      .from("clientes")
      .select("nome, cpf_cnpj, whatsapp, telefones, email, nascimento, estado, status, ativo, criado_em")
      .order("nome");
    setGerando(null);
    if (error) {
      toast.error("Não foi possível exportar os clientes", { description: error.message });
      return;
    }
    type C = NonNullable<typeof data>[number];
    const colunas = [
      { titulo: "Nome", valor: (c: C) => c.nome },
      { titulo: "WhatsApp", valor: (c: C) => (c.whatsapp || c.telefones?.[0] ? formatPhone(c.whatsapp || c.telefones?.[0] || "") : "") },
      { titulo: "E-mail", valor: (c: C) => c.email },
      { titulo: "UF", valor: (c: C) => c.estado },
      { titulo: "Situação", valor: (c: C) => c.status ?? (c.ativo ? "ativo" : "inativo") },
      { titulo: "Cadastro", valor: (c: C) => formatDate(c.criado_em) },
    ];
    if (completa) {
      colunas.splice(
        1,
        0,
        { titulo: "CPF/CNPJ", valor: (c: C) => (c.cpf_cnpj ? formatCpfCnpj(c.cpf_cnpj) : "") },
        { titulo: "Nascimento", valor: (c: C) => (c.nascimento ? formatDate(c.nascimento) : "") },
      );
    }
    baixarCsv(`clientes${completa ? "-completa" : "-contatos"}-${hoje()}.csv`, montarCsv<C>(data ?? [], colunas));
    toast.success(`${data?.length ?? 0} cliente(s) exportado(s)`);
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <CardExportar
        icon={FileSpreadsheet}
        titulo="Lista de processos"
        descricao="Planilha com número, cliente, área, ação, tribunal, vara, comarca e valor da causa."
        acoes={[{ texto: "Baixar planilha", onClick: exportarProcessos, carregando: gerando === "processos" }]}
      />
      <CardExportar
        icon={Users}
        titulo="Lista de clientes"
        descricao={
          isGestor
            ? "Contatos (sem CPF e sem nascimento) ou a lista completa, só para a gestão."
            : "Contatos dos clientes, sem CPF e sem data de nascimento."
        }
        acoes={[
          { texto: "Baixar contatos", onClick: () => exportarClientes(false), carregando: gerando === "clientes" },
          ...(isGestor
            ? [{ texto: "Baixar completa", onClick: () => exportarClientes(true), carregando: gerando === "clientes-completa", secundaria: true }]
            : []),
        ]}
      />
      <CardExportar
        icon={Calculator}
        titulo="Relatório para contador"
        descricao="DRE simplificada com receitas, inadimplência e repasses por período."
        indisponivel="Ainda não disponível. Por enquanto, use o Fechamento mensal no Financeiro."
      />
      <CardExportar
        icon={Settings2}
        titulo="Exportação personalizada"
        descricao="Escolha módulos, filtros, formato (Excel/CSV/PDF) e gere o arquivo."
        indisponivel="Ainda não disponível."
      />
      <CardExportar
        icon={Database}
        titulo="Backup completo"
        descricao="Todos os dados do sistema em arquivo .zip — clientes, processos, financeiro, modelos…"
        indisponivel="Ainda não disponível. Os dados ficam guardados no banco de dados do sistema."
      />
    </div>
  );
}

interface AcaoExportar {
  texto: string;
  onClick: () => void;
  carregando?: boolean;
  secundaria?: boolean;
}

function CardExportar({
  icon: Icon,
  titulo,
  descricao,
  acoes,
  indisponivel,
}: {
  icon: typeof Calculator;
  titulo: string;
  descricao: string;
  acoes?: AcaoExportar[];
  indisponivel?: string;
}) {
  return (
    <Card className="hover:border-gold/50 transition-colors">
      <CardHeader>
        <div className="w-10 h-10 rounded-md bg-gold/10 text-gold flex items-center justify-center mb-2">
          <Icon className="w-5 h-5" />
        </div>
        <CardTitle className="text-lg">{titulo}</CardTitle>
        <CardDescription>{descricao}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {indisponivel ? (
          <p className="text-sm text-muted-foreground">{indisponivel}</p>
        ) : (
          acoes?.map((a) => (
            <Button key={a.texto} size="sm" variant={a.secundaria ? "outline" : "default"} onClick={a.onClick} disabled={a.carregando}>
              {a.carregando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />} {a.texto}
            </Button>
          ))
        )}
      </CardContent>
    </Card>
  );
}
