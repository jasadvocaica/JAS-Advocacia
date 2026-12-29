import { gerarPlanilha } from "@/lib/planilha";

/** Gera um modelo .xlsx para importação de processos com header e exemplo. */
export function gerarModeloProcessos(): Promise<Blob> {
  const dados = [
    ["MODELO DE IMPORTAÇÃO DE PROCESSOS — LegisFlow"],
    ["Preencha a partir da linha 3. Não altere os nomes das colunas."],
    [
      "numero_cnj","nb","tipo","area_direito","tipo_acao","status",
      "valor_causa","data_distribuicao","cliente_nome","cliente_cpf",
      "vara","juiz","observacoes",
    ],
    [
      "0000001-00.2026.8.11.0000","","judicial","previdenciario",
      "BPC/LOAS","em_andamento","22252.39","15/04/2026",
      "Pessoa de Exemplo","111.222.333-96",
      "1ª Vara Federal","Nome do juiz","Negativa INSS em 10/02/2026",
    ],
  ];
  return gerarPlanilha([{ nome: "Processos", linhas: dados }]);
}

/** Gera um modelo .xlsx para importação de clientes com header e exemplo. */
export function gerarModeloClientes(): Promise<Blob> {
  const dados = [
    ["MODELO DE IMPORTAÇÃO DE CLIENTES — LegisFlow"],
    ["Preencha a partir da linha 3. Não altere os nomes das colunas."],
    [
      "nome","cpf","data_nascimento","whatsapp","email",
      "cidade","estado","profissao","como_chegou","observacoes",
    ],
    [
      "Pessoa de Exemplo","111.222.333-96","15/03/1975",
      "66999999999","pessoa@exemplo.com.br","Belém","PA",
      "Do lar","indicacao","Indicação de exemplo",
    ],
  ];
  return gerarPlanilha([{ nome: "Clientes", linhas: dados }]);
}
