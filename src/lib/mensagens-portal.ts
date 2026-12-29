export interface MensagemPortal {
  id: string;
  cliente_id: string;
  processo_id: string | null;
  remetente_tipo: string;
  texto: string;
  lida: boolean;
  criado_em: string;
  clientes?: { nome: string } | null;
}
export interface ConversaPortal {
  clienteId: string;
  nome: string;
  mensagens: MensagemPortal[];
  naoLidas: number;
  /** A última mensagem é do cliente, então ele espera resposta. */
  esperando: boolean;
  ultima: MensagemPortal;
}

/** Junta as mensagens por cliente: quem espera resposta há mais tempo vem primeiro. */
export function agruparConversas(msgs: MensagemPortal[]): ConversaPortal[] {
  const porCliente = new Map<string, MensagemPortal[]>();
  for (const m of [...msgs].sort((a, b) => a.criado_em.localeCompare(b.criado_em))) {
    const l = porCliente.get(m.cliente_id);
    if (l) l.push(m); else porCliente.set(m.cliente_id, [m]);
  }
  return [...porCliente.entries()].map(([clienteId, mensagens]) => {
    const ultima = mensagens[mensagens.length - 1];
    return {
      clienteId, mensagens, ultima,
      nome: mensagens.find((m) => m.clientes?.nome)?.clientes?.nome ?? "Cliente",
      naoLidas: mensagens.filter((m) => m.remetente_tipo === "cliente" && !m.lida).length,
      esperando: ultima.remetente_tipo === "cliente",
    };
  }).sort((a, b) =>
    Number(b.esperando) - Number(a.esperando) ||
    (a.esperando ? a.ultima.criado_em.localeCompare(b.ultima.criado_em) : b.ultima.criado_em.localeCompare(a.ultima.criado_em)));
}
