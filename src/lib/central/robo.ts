import type { Conversa, EstadoCentral, Rascunho, Tese } from "./tipos";

/**
 * Robô SIMULADO: segue regras simples, sem inteligência artificial e sem internet.
 * Ele só escreve rascunhos. Quem envia é sempre uma pessoa do escritório.
 */
const limpar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const lista = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
export const temPalavra = (texto: string, palavra: string) => ` ${limpar(texto).replace(/[^a-z0-9]+/g, " ")} `.includes(` ${limpar(palavra).replace(/[^a-z0-9]+/g, " ")} `);

export function descobrirTese(e: EstadoCentral, texto: string): Tese | null {
  const achadas = e.teses.filter((t) => lista(t.palavras).some((p) => temPalavra(texto, p)));
  // Duas teses possíveis: o robô não escolhe, uma pessoa decide.
  return achadas.length === 1 ? achadas[0] : null;
}

/** Tira as perguntas que só valem em alguns casos, quando não é o caso desta pessoa. */
export function perguntasQueValem(t: Tese, c: Conversa) {
  return t.perguntas.filter((p) => !p.se || !p.se.palavra.trim() || lista(p.se.palavra).some((x) => temPalavra(c.respostas[p.se!.perguntaId] ?? "", x)));
}

export function proximaPergunta(t: Tese | null, c: Conversa) {
  return t ? perguntasQueValem(t, c).find((p) => !c.respostas[p.id]) ?? null : null;
}

export function escreverRascunho(e: EstadoCentral, c: Conversa): Rascunho {
  const m = c.mensagens[c.mensagens.length - 1];
  const arquivo = m?.de === "pessoa" && (m.tipo === "foto" || m.tipo === "documento");
  const tese = e.teses.find((t) => t.id === c.teseId) ?? null;
  if (!tese) return { texto: "Me conta o que está acontecendo, que eu te ajudo por aqui. Pode mandar áudio, se preferir.", perguntaId: null };
  const p = proximaPergunta(tese, c);
  if (!p) return { texto: e.robo.textoFim, perguntaId: null };
  const antes = arquivo ? "Recebi, obrigada. " : Object.keys(c.respostas).length ? "Entendi. " : "";
  return { texto: `${antes}${p.texto}`, perguntaId: p.id };
}

/** O que o robô faz quando a pessoa escreve. Recebe a conversa já com a mensagem nova. */
export function reagirAMensagem(e: EstadoCentral, c: Conversa): Conversa {
  const m = c.mensagens[c.mensagens.length - 1];
  const parar = (motivo: string): Conversa => ({ ...c, rascunho: null, roboParado: motivo });
  if (c.ficha) return parar("já é cliente");
  if (m.tipo === "audio") return e.robo.pararNoAudio ? parar("a pessoa mandou áudio") : { ...c, rascunho: null };
  const pediu = lista(e.robo.palavrasParaPessoa).find((p) => temPalavra(m.texto, p));
  if (pediu) return parar(`a pessoa falou em “${pediu}”`);
  if (c.roboParado) return c;

  let n = c;
  const pergunta = e.teses.find((t) => t.id === c.teseId)?.perguntas.find((p) => p.id === c.perguntaFeitaId);
  if (m.tipo === "texto" && pergunta && !c.respostas[pergunta.id]) {
    n = { ...n, respostas: { ...n.respostas, [pergunta.id]: m.texto }, perguntaFeitaId: null };
  }
  if (!n.teseId) n = { ...n, teseId: descobrirTese(e, m.texto)?.id ?? null };
  if (e.teses.find((t) => t.id === n.teseId)?.robo === false) return { ...n, rascunho: null, roboParado: "desligado nesta tese" };
  return { ...n, rascunho: e.robo.rascunhos ? escreverRascunho(e, n) : null };
}
