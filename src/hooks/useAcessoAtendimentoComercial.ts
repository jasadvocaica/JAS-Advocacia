import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useResponsavelComunicacao } from "@/hooks/useResponsavelComunicacao";
import { contexto } from "@/pages/marketing/api";

/** Mesma regra de ComercialRoute, para o menu não levar ninguém a "sem permissão". */
export function useAcessoAtendimentoComercial(): boolean {
  const { user, isGestor } = useAuth();
  const { data: departamento } = useQuery({
    queryKey: ["mkt-contexto", user?.id],
    queryFn: contexto,
    enabled: !!user?.id && !isGestor,
    retry: false,
  });
  const { data: responsavel } = useResponsavelComunicacao();
  return isGestor
    || !!departamento?.permissoes.comercial
    || (!!user?.id && !!responsavel?.ativo && responsavel.user_id === user.id);
}
