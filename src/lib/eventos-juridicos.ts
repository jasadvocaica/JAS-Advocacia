import { addDays, differenceInCalendarDays, format, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";

export type TipoEvento = "audiencia" | "pericia" | "conciliacao" | "reuniao";
export type GrupoEvento = "sem_resultado" | "hoje" | "amanha" | "semana" | "depois";

export const GRUPOS_EVENTO: { id: GrupoEvento; titulo: string }[] = [
  { id: "sem_resultado", titulo: "Já passaram e estão sem resultado" },
  { id: "hoje", titulo: "Hoje" },
  { id: "amanha", titulo: "Amanhã" },
  { id: "semana", titulo: "Próximos 7 dias" },
  { id: "depois", titulo: "Mais para a frente" },
];

export interface EventoJuridico {
  id: string;
  titulo: string;
  tipo: TipoEvento;
  status: string;
  data_vencimento: string;
  local: string | null;
  link_virtual: string | null;
  vara: string | null;
  o_que_levar: string | null;
  cliente_confirmado: boolean | null;
  responsavel_id: string | null;
  cliente: { id: string; nome: string; whatsapp: string | null } | null;
  processo: { id: string; numero_cnj: string | null } | null;
  responsavel: { id: string; nome: string } | null;
}

/** Horário "HH:mm", ou null quando o item foi salvo só com o dia (meia-noite). */
export function horaDoEvento(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  const h = format(d, "HH:mm");
  return h === "00:00" ? null : h;
}

export function juntarDataHora(data: Date, hora: string): Date {
  const r = startOfDay(data);
  const m = /^(\d{2}):(\d{2})/.exec(hora);
  if (m) r.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return r;
}

export function grupoDoEvento(iso: string, agora: Date): GrupoEvento {
  const dias = differenceInCalendarDays(new Date(iso), agora);
  if (dias < 0) return "sem_resultado";
  if (dias === 0) return "hoje";
  if (dias === 1) return "amanha";
  return new Date(iso) <= addDays(startOfDay(agora), 8) ? "semana" : "depois";
}

/** O que falta para o evento estar pronto. A lista vazia quer dizer tudo certo. */
export function faltasDoEvento(e: EventoJuridico): string[] {
  const f: string[] = [];
  if (!horaDoEvento(e.data_vencimento)) f.push("horário");
  if (!e.local && !e.link_virtual) f.push("local ou link");
  if (e.tipo !== "reuniao" && !e.o_que_levar) f.push("o que levar");
  if (!e.responsavel_id) f.push("quem acompanha");
  return f;
}

const NOME: Record<TipoEvento, string> = {
  audiencia: "sua audiência", pericia: "sua perícia", conciliacao: "sua audiência de conciliação", reuniao: "nossa reunião",
};

/** Texto do lembrete para o cliente. A pessoa copia ou abre no WhatsApp e envia ela mesma. */
export function textoLembrete(e: EventoJuridico): string {
  const nome = e.cliente?.nome.trim().split(/\s+/)[0];
  const d = new Date(e.data_vencimento);
  const hora = horaDoEvento(e.data_vencimento);
  const linhas = [
    `Olá${nome ? `, ${nome}` : ""}! Aqui é do escritório Juliana Araújo Advocacia.`,
    "",
    `Passando para lembrar de ${NOME[e.tipo]}: ${format(d, "EEEE, dd/MM/yyyy", { locale: ptBR })}${hora ? `, às ${hora}` : ""}.`,
  ];
  if (e.local) linhas.push(`Local: ${e.local}`);
  if (e.link_virtual) linhas.push(`Link: ${e.link_virtual}`);
  if (e.o_que_levar) linhas.push(`Leve: ${e.o_que_levar}`);
  linhas.push("", "Você confirma que vai?");
  return linhas.join("\n");
}
