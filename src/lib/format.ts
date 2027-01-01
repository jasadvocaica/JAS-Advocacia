/* Brazilian formatting helpers */

export const formatCPF = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
};

export const formatCNPJ = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
};

export const formatCpfCnpj = (v: string) => {
  const d = v.replace(/\D/g, "");
  return d.length <= 11 ? formatCPF(v) : formatCNPJ(v);
};

export const formatPhone = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 10) {
    return d.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3").replace(/-$/, "");
  }
  return d.replace(/(\d{2})(\d{5})(\d{0,4})/, "($1) $2-$3").replace(/-$/, "");
};

export const formatCEP = (v: string) =>
  v.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");

export const formatCNJ = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 20);
  return d
    .replace(/^(\d{7})(\d)/, "$1-$2")
    .replace(/^(\d{7}-\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{7}-\d{2}\.\d{4})(\d)/, "$1.$2")
    .replace(/^(\d{7}-\d{2}\.\d{4}\.\d)(\d)/, "$1.$2")
    .replace(/^(\d{7}-\d{2}\.\d{4}\.\d\.\d{2})(\d)/, "$1.$2");
};

export const formatBRL = (v: number | null | undefined) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v ?? 0);

/**
 * Lê uma data do banco. Datas sem hora ("1990-05-10") são lidas como dia local;
 * com `new Date("1990-05-10")` o navegador lê em UTC e, em Cuiabá, mostra o dia anterior.
 */
export const parseDataLocal = (v: string | Date): Date => {
  if (v instanceof Date) return v;
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : new Date(v);
};

export const formatDate = (v: string | Date | null | undefined) => {
  if (!v) return "—";
  const d = parseDataLocal(v);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR");
};

export const formatDateTime = (v: string | Date | null | undefined) => {
  if (!v) return "—";
  // Data sem hora: mostrar só o dia, sem recuar para a noite anterior pelo fuso.
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return formatDate(v);
  const d = typeof v === "string" ? new Date(v) : v;
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};

/** Dias de calendário até a data: hoje = 0, amanhã = 1, ontem = -1. A hora não conta. */
export const diasAte = (v: string | Date, agora: Date = new Date()): number => {
  const d = parseDataLocal(v);
  const dia = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  return Math.round((dia(d) - dia(agora)) / 86_400_000);
};

export const onlyDigits = (v: string) => v.replace(/\D/g, "");
