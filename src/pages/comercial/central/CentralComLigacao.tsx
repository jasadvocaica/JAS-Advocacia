import CentralAtendimento from "./CentralAtendimento";
import { ligacaoSupabase } from "./agente/ligacaoSupabase";

/** A central dentro do sistema: a agente procura o servidor e, se ele ainda não existir, segue no modo de teste. */
export default function CentralComLigacao() {
  return <CentralAtendimento ligacao={ligacaoSupabase} />;
}
