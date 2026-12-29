import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Wallet, TrendingUp, AlertCircle, Clock, CheckCircle2, Plus,
  FileText, ArrowUpRight, Loader2, Users, HandCoins, Settings, Calculator,
  TrendingDown, Package, GitCompare, ReceiptText, Scale,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { formatBRL, formatDate } from "@/lib/format";

interface KPIs {
  recebidoMes: number;
  aReceber30: number;
  atrasado: number;
  exitoEstimado: number;
  contratosAtivos: number;
  parcelasAtrasadas: number;
  repassesPendentes: number;
  diligenciasContratado: number;
  diligenciasRecebido: number;
  diligenciasAReceber: number;
  diligenciasCustos: number;
  diligenciasLucro: number;
  despesasMes: number;
  saldoRealizado: number;
  previsto30: number;
  previsto60: number;
  previsto90: number;
  inadimplenciaPercentual: number;
  atraso1a7: number;
  atraso8a30: number;
  atrasoMais30: number;
  asaasPendentes: number;
  asaasErros: number;
}

interface ParcelaProx {
  id: string;
  numero_parcela: number;
  valor: number;
  data_vencimento: string;
  status: string;
  contrato_id: string;
  cliente_nome?: string;
}

export default function FinanceiroDashboard() {
  const { hasPermission, isGestor, roles } = useAuth();
  const podeVerCaixa = isGestor || roles.includes("controladoria");
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<KPIs>({
    recebidoMes: 0, aReceber30: 0, atrasado: 0, exitoEstimado: 0,
    contratosAtivos: 0, parcelasAtrasadas: 0, repassesPendentes: 0,
    diligenciasContratado: 0, diligenciasRecebido: 0, diligenciasAReceber: 0,
    diligenciasCustos: 0, diligenciasLucro: 0,
    despesasMes: 0, saldoRealizado: 0, previsto30: 0, previsto60: 0, previsto90: 0, inadimplenciaPercentual: 0,
    atraso1a7: 0, atraso8a30: 0, atrasoMais30: 0, asaasPendentes: 0, asaasErros: 0,
  });
  const [proximas, setProximas] = useState<ParcelaProx[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      const hoje = new Date();
      const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().slice(0, 10);
      const inicioProximoMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1).toISOString().slice(0, 10);
      const fim30 = new Date(hoje.getTime() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
      const fim60 = new Date(hoje.getTime() + 60 * 24 * 3600 * 1000).toISOString().slice(0, 10);
      const fim90 = new Date(hoje.getTime() + 90 * 24 * 3600 * 1000).toISOString().slice(0, 10);
      const hojeIso = hoje.toISOString().slice(0, 10);

      const [pagsMes, parc30, parcAtraso, contAtivos, exitoEst, repPend, proximasRes, diligenciasMes, saidasMes, todasAbertas, diligenciasAbertas, asaasParcelas, asaasDiligencias] = await Promise.all([
        supabase.from("honorarios_pagamentos").select("valor_recebido").gte("data_pagamento", inicioMes),
        supabase.from("honorarios_parcelas").select("valor").eq("status", "pendente").lte("data_vencimento", fim30).gte("data_vencimento", hojeIso),
        supabase.from("honorarios_parcelas").select("valor, id").in("status", ["pendente", "atrasado"]).lt("data_vencimento", hojeIso),
        supabase.from("honorarios_contratos").select("id", { count: "exact", head: true }).eq("status", "ativo"),
        supabase.from("honorarios_contratos").select("valor_exito_estimado").eq("alta_probabilidade_exito", true).not("valor_exito_estimado", "is", null),
        supabase.from("honorarios_repasses").select("valor_repasse").eq("status", "pendente"),
        supabase.from("honorarios_parcelas")
          .select("id, numero_parcela, valor, data_vencimento, status, contrato_id")
          .in("status", ["pendente", "atrasado"])
          .order("data_vencimento", { ascending: true })
          .limit(10),
        (supabase as any).from("diligencias")
          .select("valor_contratado,valor_recebido,custo_total,pagamento_status")
          .eq("natureza_receita", "escritorio")
          .gte("data_hora", inicioMes + "T00:00:00-04:00")
          .lt("data_hora", inicioProximoMes + "T00:00:00-04:00"),
        (supabase as any).from("financeiro_saidas")
          .select("valor,status,data_pagamento,data_competencia")
          .gte("data_competencia", inicioMes).lt("data_competencia", inicioProximoMes),
        supabase.from("honorarios_parcelas")
          .select("valor,data_vencimento,status")
          .in("status", ["pendente", "atrasado"]),
        (supabase as any).from("diligencias")
          .select("valor_contratado,valor_recebido,data_vencimento_cobranca,pagamento_status")
          .eq("natureza_receita", "escritorio")
          .in("pagamento_status", ["a_receber", "parcial"]),
        supabase.from("honorarios_parcelas")
          .select("asaas_status,asaas_ultimo_erro")
          .not("asaas_payment_id", "is", null),
        (supabase as any).from("diligencias")
          .select("asaas_status,asaas_ultimo_erro")
          .eq("natureza_receita", "escritorio")
          .not("asaas_payment_id", "is", null),
      ]);

      if (!alive) return;

      const recebidoMes = (pagsMes.data ?? []).reduce((s, p: any) => s + Number(p.valor_recebido), 0);
      const aReceber30 = (parc30.data ?? []).reduce((s, p: any) => s + Number(p.valor), 0);
      const atrasadoArr = parcAtraso.data ?? [];
      const atrasado = atrasadoArr.reduce((s, p: any) => s + Number(p.valor), 0);
      const exitoEstimado = (exitoEst.data ?? []).reduce((s, c: any) => s + Number(c.valor_exito_estimado ?? 0), 0);
      const repassesPendentes = (repPend.data ?? []).reduce((s, r: any) => s + Number(r.valor_repasse), 0);
      const diligencias = (diligenciasMes.data ?? []) as any[];
      const diligenciasContratado = diligencias.reduce((s, d) => s + Number(d.valor_contratado ?? 0), 0);
      const diligenciasRecebido = diligencias.reduce((s, d) => s + Number(d.valor_recebido ?? 0), 0);
      const diligenciasCustos = diligencias.reduce((s, d) => s + Number(d.custo_total ?? 0), 0);
      const diligenciasAReceber = diligencias
        .filter(d => ["a_receber", "parcial"].includes(d.pagamento_status))
        .reduce((s, d) => s + Math.max(0, Number(d.valor_contratado ?? 0) - Number(d.valor_recebido ?? 0)), 0);
      const diligenciasLucro = diligenciasRecebido - diligenciasCustos;
      const despesasMes = ((saidasMes.data ?? []) as any[])
        .filter(s => s.status === "pago" || Boolean(s.data_pagamento))
        .reduce((sum, s) => sum + Number(s.valor ?? 0), 0);
      const recebimentosTotais = recebidoMes + diligenciasRecebido;
      const saldoRealizado = recebimentosTotais - despesasMes - repassesPendentes;
      const abertas = (todasAbertas.data ?? []) as any[];
      const diligAbertas = (diligenciasAbertas.data ?? []) as any[];
      const valorAbertoHonorarios = abertas.reduce((s, p) => s + Number(p.valor ?? 0), 0);
      const valorAbertoDiligencias = diligAbertas.reduce((s, d) => s + Math.max(0, Number(d.valor_contratado ?? 0) - Number(d.valor_recebido ?? 0)), 0);
      const totalCarteiraAberta = valorAbertoHonorarios + valorAbertoDiligencias;
      const emAtrasoGeral = abertas.filter(p => p.data_vencimento < hojeIso)
        .reduce((s, p) => s + Number(p.valor ?? 0), 0)
        + diligAbertas.filter(d => d.data_vencimento_cobranca && d.data_vencimento_cobranca < hojeIso)
          .reduce((s, d) => s + Math.max(0, Number(d.valor_contratado ?? 0) - Number(d.valor_recebido ?? 0)), 0);
      const diasAtraso = (data: string) => Math.floor((hoje.getTime() - new Date(data + "T00:00:00").getTime()) / 86400000);
      const atraso1a7 = abertas.filter(p => diasAtraso(p.data_vencimento) >= 1 && diasAtraso(p.data_vencimento) <= 7).reduce((s, p) => s + Number(p.valor ?? 0), 0);
      const atraso8a30 = abertas.filter(p => diasAtraso(p.data_vencimento) >= 8 && diasAtraso(p.data_vencimento) <= 30).reduce((s, p) => s + Number(p.valor ?? 0), 0);
      const atrasoMais30 = abertas.filter(p => diasAtraso(p.data_vencimento) > 30).reduce((s, p) => s + Number(p.valor ?? 0), 0);
      const saldoDiligencia = (d: any) => Math.max(0, Number(d.valor_contratado ?? 0) - Number(d.valor_recebido ?? 0));
      const previstoAte = (limite: string) =>
        abertas.filter(p => p.data_vencimento >= hojeIso && p.data_vencimento <= limite)
          .reduce((s, p) => s + Number(p.valor ?? 0), 0) +
        diligAbertas.filter(d => d.data_vencimento_cobranca && d.data_vencimento_cobranca >= hojeIso && d.data_vencimento_cobranca <= limite)
          .reduce((s, d) => s + saldoDiligencia(d), 0);
      const asaasTodos = [...((asaasParcelas.data ?? []) as any[]), ...((asaasDiligencias.data ?? []) as any[])];
      const asaasPendentes = asaasTodos.filter(a => !["RECEIVED", "CONFIRMED", "REFUNDED", "DELETED"].includes(String(a.asaas_status ?? ""))).length;
      const asaasErros = asaasTodos.filter(a => Boolean(a.asaas_ultimo_erro)).length;

      // Buscar nomes de clientes para próximas parcelas
      const proxList = (proximasRes.data as any[]) ?? [];
      const contratoIds = Array.from(new Set(proxList.map(p => p.contrato_id)));
      let nomeMap: Record<string, string> = {};
      if (contratoIds.length) {
        const { data: cons } = await supabase
          .from("honorarios_contratos")
          .select("id, cliente_id, clientes:cliente_id(nome)")
          .in("id", contratoIds);
        (cons ?? []).forEach((c: any) => { nomeMap[c.id] = c.clientes?.nome ?? "—"; });
      }

      setKpis({
        recebidoMes: recebimentosTotais,
        aReceber30: aReceber30 + diligAbertas.filter(d => d.data_vencimento_cobranca && d.data_vencimento_cobranca >= hojeIso && d.data_vencimento_cobranca <= fim30).reduce((s, d) => s + Math.max(0, Number(d.valor_contratado ?? 0) - Number(d.valor_recebido ?? 0)), 0),
        atrasado,
        exitoEstimado,
        contratosAtivos: contAtivos.count ?? 0,
        parcelasAtrasadas: atrasadoArr.length,
        repassesPendentes,
        diligenciasContratado,
        diligenciasRecebido,
        diligenciasAReceber,
        diligenciasCustos,
        diligenciasLucro,
        despesasMes,
        saldoRealizado,
        previsto30: previstoAte(fim30),
        previsto60: previstoAte(fim60),
        previsto90: previstoAte(fim90),
        inadimplenciaPercentual: totalCarteiraAberta > 0 ? (emAtrasoGeral / totalCarteiraAberta) * 100 : 0,
        atraso1a7,
        atraso8a30,
        atrasoMais30,
        asaasPendentes,
        asaasErros,
      });
      setProximas(proxList.map(p => ({ ...p, cliente_nome: nomeMap[p.contrato_id] })));
      setLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financeiro"
        description="Visão geral de honorários, diligências, recebimentos e repasses"
      >
        <Button asChild variant="outline" size="sm">
          <Link to="/financeiro/teses"><Scale className="w-4 h-4" /> Quanto rende cada tese</Link>
        </Button>
        {isGestor && (
          <Button asChild variant="outline" size="sm">
            <Link to="/financeiro/dashboard">
              <TrendingUp className="w-4 h-4" /> Visão executiva
            </Link>
          </Button>
        )}
        {hasPermission("financeiro", "criar") && (
          <Button asChild variant="gold" size="sm">
            <Link to="/financeiro/contratos/novo">
              <Plus className="w-4 h-4" /> Novo contrato
            </Link>
          </Button>
        )}
      </PageHeader>

      {loading ? (
        <Card className="p-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </Card>
      ) : (
        <>
          {/* KPIs principais */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              icon={<CheckCircle2 className="w-3.5 h-3.5 text-success" />}
              label="Recebido no mês"
              value={formatBRL(kpis.recebidoMes)}
            />
            <KpiCard
              icon={<Clock className="w-3.5 h-3.5 text-amber-600" />}
              label="A receber (30d)"
              value={formatBRL(kpis.aReceber30)}
            />
            <KpiCard
              icon={<AlertCircle className="w-3.5 h-3.5 text-destructive" />}
              label="Em atraso"
              value={formatBRL(kpis.atrasado)}
              sub={`${kpis.parcelasAtrasadas} parcela${kpis.parcelasAtrasadas !== 1 ? "s" : ""}`}
            />
            <KpiCard
              icon={<TrendingUp className="w-3.5 h-3.5 text-gold" />}
              label="Êxito estimado"
              value={formatBRL(kpis.exitoEstimado)}
              sub="alta probabilidade"
            />
          </div>

          <Card className="p-5 border-primary/20">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-lg">Fluxo de caixa do mês</h3>
                <p className="text-xs text-muted-foreground">Entradas, saídas, compromissos e saldo efetivo</p>
              </div>
              <Button asChild variant="outline" size="sm"><Link to="/financeiro/dashboard">Análise executiva <ArrowUpRight className="w-3.5 h-3.5" /></Link></Button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard icon={<TrendingUp className="w-3.5 h-3.5 text-success" />} label="Entradas realizadas" value={formatBRL(kpis.recebidoMes)} />
              <KpiCard icon={<TrendingDown className="w-3.5 h-3.5 text-destructive" />} label="Despesas pagas" value={formatBRL(kpis.despesasMes)} />
              <KpiCard icon={<Wallet className="w-3.5 h-3.5 text-primary" />} label="Saldo realizado" value={formatBRL(kpis.saldoRealizado)} />
              <KpiCard icon={<Clock className="w-3.5 h-3.5 text-amber-600" />} label="A receber em 30d" value={formatBRL(kpis.previsto30)} />
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-lg">Previsão de recebimentos</h3>
                <p className="text-xs text-muted-foreground">Honorários e diligências com vencimento futuro</p>
              </div>
              <Button asChild variant="outline" size="sm"><Link to="/financeiro/parcelas">Ver parcelas <ArrowUpRight className="w-3.5 h-3.5" /></Link></Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <KpiCard icon={<Clock className="w-3.5 h-3.5 text-primary" />} label="Próximos 30 dias" value={formatBRL(kpis.previsto30)} />
              <KpiCard icon={<Clock className="w-3.5 h-3.5 text-amber-600" />} label="Próximos 60 dias" value={formatBRL(kpis.previsto60)} />
              <KpiCard icon={<Clock className="w-3.5 h-3.5 text-gold" />} label="Próximos 90 dias" value={formatBRL(kpis.previsto90)} />
            </div>
          </Card>

          <Card className={`p-5 ${kpis.inadimplenciaPercentual > 0 ? "border-destructive/30" : "border-success/30"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-lg">Inadimplência e cobrança</h3>
                <p className="text-xs text-muted-foreground">Atrasos por faixa e saúde da integração Asaas</p>
              </div>
              <div className="flex gap-2">
                <Badge variant="outline">{kpis.inadimplenciaPercentual.toFixed(1)}% inadimplência</Badge>
                {kpis.asaasErros > 0 && <Badge variant="destructive">{kpis.asaasErros} erro(s) Asaas</Badge>}
              </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <KpiCard icon={<AlertCircle className="w-3.5 h-3.5 text-amber-600" />} label="Atraso 1–7 dias" value={formatBRL(kpis.atraso1a7)} />
              <KpiCard icon={<AlertCircle className="w-3.5 h-3.5 text-orange-600" />} label="Atraso 8–30 dias" value={formatBRL(kpis.atraso8a30)} />
              <KpiCard icon={<AlertCircle className="w-3.5 h-3.5 text-destructive" />} label="Atraso +30 dias" value={formatBRL(kpis.atrasoMais30)} />
              <KpiCard icon={<ReceiptText className="w-3.5 h-3.5 text-primary" />} label="Cobranças Asaas abertas" value={String(kpis.asaasPendentes)} />
              <Button asChild variant="outline" className="h-auto min-h-[84px]"><Link to="/financeiro/conciliacao">Conciliar cobranças <ArrowUpRight className="w-4 h-4" /></Link></Button>
            </div>
          </Card>

          <Card className="p-5 border-primary/20">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-lg">Diligências no mês</h3>
                <p className="text-xs text-muted-foreground">Valores consolidados automaticamente, sem lançamento duplicado</p>
              </div>
              <Button asChild variant="outline" size="sm"><Link to="/diligencias">Abrir diligências <ArrowUpRight className="w-3.5 h-3.5" /></Link></Button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <KpiCard icon={<FileText className="w-3.5 h-3.5 text-primary" />} label="Contratado" value={formatBRL(kpis.diligenciasContratado)} />
              <KpiCard icon={<CheckCircle2 className="w-3.5 h-3.5 text-success" />} label="Recebido" value={formatBRL(kpis.diligenciasRecebido)} />
              <KpiCard icon={<Clock className="w-3.5 h-3.5 text-amber-600" />} label="A receber" value={formatBRL(kpis.diligenciasAReceber)} />
              <KpiCard icon={<TrendingDown className="w-3.5 h-3.5 text-destructive" />} label="Custos" value={formatBRL(kpis.diligenciasCustos)} />
              <KpiCard icon={<TrendingUp className="w-3.5 h-3.5 text-gold" />} label="Lucro realizado" value={formatBRL(kpis.diligenciasLucro)} />
            </div>
          </Card>

          {/* Grupos organizados */}
          <div className="grid lg:grid-cols-2 gap-4">
            <SecaoAtalhos
              titulo="Receitas"
              descricao="Contratos, parcelas e pagamentos recebidos"
              cor="text-success"
              atalhos={[
                { to: "/financeiro/contratos", icon: FileText, label: "Contratos", badge: String(kpis.contratosAtivos), sub: "ativos" },
                { to: "/financeiro/parcelas", icon: CheckCircle2, label: "Parcelas a receber", sub: "baixa em lote" },
                { to: "/financeiro/pagamentos", icon: Wallet, label: "Pagamentos", sub: "histórico" },
                { to: "/diligencias", icon: Calculator, label: "Financeiro de diligências", badge: kpis.diligenciasAReceber > 0 ? formatBRL(kpis.diligenciasAReceber) : undefined, sub: "custos, lucro e recebimentos" },
              ]}
            />

            <SecaoAtalhos
              titulo="Repasses & comissões"
              descricao="Parceiros e equipe interna"
              cor="text-gold"
              atalhos={[
                { to: "/financeiro/repasses", icon: HandCoins, label: "Repasses a parceiros", badge: kpis.repassesPendentes > 0 ? formatBRL(kpis.repassesPendentes) : undefined, sub: "pendentes" },
                ...(isGestor ? [{ to: "/financeiro/comissoes-fechamento", icon: Calculator, label: "Comissões de fechamento", sub: "equipe interna" }] : []),
              ]}
            />

            {podeVerCaixa && (
              <SecaoAtalhos
                titulo="Despesas & caixa"
                descricao="Saídas, suprimentos e conciliação"
                cor="text-destructive"
                atalhos={[
                  { to: "/financeiro/saidas", icon: TrendingDown, label: "Saídas", sub: "despesas do escritório" },
                  { to: "/financeiro/suprimentos", icon: Package, label: "Suprimentos", sub: "recorrentes" },
                  { to: "/financeiro/conciliacao", icon: GitCompare, label: "Conciliação", sub: "pagamentos × parcelas" },
                ]}
              />
            )}

            {isGestor && (
              <SecaoAtalhos
                titulo="Gestão"
                descricao="Fechamento mensal e configurações"
                cor="text-primary"
                atalhos={[
                  { to: "/financeiro/fechamento", icon: Calculator, label: "Fechamento mensal", sub: "consolidado do mês" },
                  { to: "/financeiro/configuracoes", icon: Settings, label: "Configurações", sub: "alertas e padrões" },
                ]}
              />
            )}
          </div>

          {/* Próximas parcelas */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-gold" />
                <h3 className="font-display text-lg">Próximas parcelas</h3>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/financeiro/pagamentos">Ver todas <ArrowUpRight className="w-3.5 h-3.5 ml-1" /></Link>
              </Button>
            </div>

            {proximas.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Nenhuma parcela pendente nos próximos dias.
              </p>
            ) : (
              <div className="divide-y">
                {proximas.map((p) => {
                  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
                  const venc = new Date(p.data_vencimento + "T00:00:00");
                  const atrasado = p.status === "atrasado" || venc < hoje;
                  return (
                    <Link
                      key={p.id}
                      to={`/financeiro/contratos/${p.contrato_id}`}
                      className="flex items-center justify-between py-2.5 gap-3 hover:bg-muted/40 -mx-2 px-2 rounded transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Badge
                          variant="outline"
                          className={atrasado
                            ? "bg-destructive/10 text-destructive border-destructive/30"
                            : "bg-amber-500/15 text-amber-600 border-amber-500/30"}
                        >
                          {atrasado ? "atrasado" : "pendente"}
                        </Badge>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{p.cliente_nome ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">
                            Parc. #{p.numero_parcela} · venc. {formatDate(p.data_vencimento)}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-medium shrink-0">
                        {formatBRL(Number(p.valor))}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function KpiCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
        {icon} {label}
      </div>
      <p className="font-display text-2xl mt-1">{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
    </Card>
  );
}

type AtalhoItem = { to: string; icon: typeof Users; label: string; badge?: string; sub?: string };

function SecaoAtalhos({ titulo, descricao, cor, atalhos }: { titulo: string; descricao: string; cor: string; atalhos: AtalhoItem[] }) {
  if (atalhos.length === 0) return null;
  return (
    <Card className="p-4">
      <div className="mb-3">
        <h3 className={`font-display text-base ${cor}`}>{titulo}</h3>
        <p className="text-xs text-muted-foreground">{descricao}</p>
      </div>
      <div className="space-y-1.5">
        {atalhos.map((a) => (
          <Link
            key={a.to}
            to={a.to}
            className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors group"
          >
            <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center shrink-0 group-hover:bg-gold/10 transition-colors">
              <a.icon className="w-4 h-4 text-muted-foreground group-hover:text-gold-dark transition-colors" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{a.label}</p>
              {a.sub && <p className="text-[11px] text-muted-foreground truncate">{a.sub}</p>}
            </div>
            {a.badge && (
              <Badge variant="outline" className="bg-gold/10 text-gold-dark border-gold/30 shrink-0">
                {a.badge}
              </Badge>
            )}
            <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-gold transition-colors shrink-0" />
          </Link>
        ))}
      </div>
    </Card>
  );
}
