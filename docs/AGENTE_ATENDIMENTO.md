# Agente de atendimento

Uma agente por setor, com um roteiro por tese. Fica em Comercial, Central, **Agentes** (só gestora).
Hoje só conversa com pessoas inventadas: não existe caminho no código que mande mensagem, proposta ou contrato a alguém.

## Quem faz o quê
- **IA:** lê a mensagem, separa as respostas e escreve uma frase curta de acolhida. Só isso.
- **Sistema:** escolhe a próxima pergunta, o valor da tabela, o link, o contrato e a hora de parar.
- **Gestora:** aceita o caso antes de qualquer proposta e assina por último. O contrato começa com o toque dela;
  o modo "sozinha" vale só em tese liberada, com valor da tabela, sem mudança e sem sinal de alerta.

## Onde está
| Parte | Arquivo |
| --- | --- |
| Regras puras, pedido à OpenAI e travas | `supabase/functions/_shared/agente-atendimento.ts` |
| Servidor (situação, ler, guardar, ensaiar) | `supabase/functions/agente-atendimento/index.ts` |
| Tabelas de configuração e gasto | `supabase/migrations/20261229150000_agente_atendimento.sql` |
| Telas | `src/pages/comercial/central/agente/` |
| Testes | `src/lib/central/agente.test.ts`, `Agentes.test.tsx`, `tests/agentes/agente-atendimento-sql.mjs` |

Perguntas, honorários e textos do escritório **não ficam no repositório**, que é público. Entram pela tela, em
"O que ligar", "Trazer uma configuração copiada", e depois vão para o banco em "Guardar no sistema".

## Ordem para ligar
1. Supabase: backup, migration `20261229150000` e publicação da função `agente-atendimento`.
2. `OPENAI_API_KEY` no cofre do Supabase (nunca em mensagem, código ou tela). Já dá para ensaiar com a IA de verdade.
3. WhatsApp oficial (número novo, Meta, cartão): segredos `META_WHATSAPP_*`.
4. ZapSign com acesso por API: `ZAPSIGN_PRODUCTION_TOKEN` e liberação `ZAPSIGN_PRODUCTION_ENABLED`.

## Falta para o uso real (não construído)
- Ligar a agente às mensagens que chegam (`whatsapp-webhook`), com fila e registro do que foi dito. Primeiro só como rascunho.
- Formulário com link seguro para nome, CPF e endereço, gravando direto no cadastro.
- Criar a contratação com os modelos do escritório e mandar pela função `comercial-zapsign`, que já existe.
- Transcrição de áudio e as tabelas da própria central (setores, teses e conversas).

## Travas
Limite de gasto por agente e por mês, reservado antes de cada chamada; `store: false`; número comprido e e-mail
escondidos antes do envio; frase da IA com promessa, valor, link, prazo ou pedido de documento é cortada; botão de desligar
por agente e por tese; registro de erro sem nenhum texto da conversa.
