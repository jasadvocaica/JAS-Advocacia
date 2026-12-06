-- =====================================================================
-- Juris One — lista de contratos sem encaminhamento (mutirão)
-- Aditiva e reaplicável. Depende de 20261206210000_juris_one_preprocessual_mutirao.sql.
--
-- Mesmo critério do indicador `contratos_sem_encaminhamento` de mutirao_indicadores():
-- contrato com status diferente de cancelado, sem processo vinculado e sem caso registrado.
-- Retorna só identificação (sem valores financeiros), para quem trabalha com clientes.
-- =====================================================================
CREATE OR REPLACE FUNCTION public.mutirao_contratos_sem_encaminhamento(
  _limite integer DEFAULT 50, _deslocamento integer DEFAULT 0
) RETURNS TABLE (
  contrato_id uuid, cliente_id uuid, cliente_nome text, tipo text,
  data_assinatura date, status text, total bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT (public.is_gestor(v_uid) OR (public.is_interno_ativo(v_uid)
      AND public.has_permission(v_uid, 'clientes'::public.modulo, 'visualizar'::public.acao_permissao))) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH base AS (
    SELECT h.id, h.cliente_id, c.nome, h.tipo::text AS tipo, h.data_assinatura, h.status
    FROM public.honorarios_contratos h
    JOIN public.clientes c ON c.id = h.cliente_id
    WHERE COALESCE(h.status, '') NOT IN ('cancelado','encerrado','rescindido')
      AND h.processo_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM public.casos_juridicos cj WHERE cj.contrato_id = h.id)
  )
  SELECT b.id, b.cliente_id, b.nome, b.tipo, b.data_assinatura, b.status, count(*) OVER ()
  FROM base b
  ORDER BY b.data_assinatura ASC NULLS LAST, b.nome
  LIMIT LEAST(GREATEST(_limite, 1), 200) OFFSET GREATEST(_deslocamento, 0);
END $$;

REVOKE ALL ON FUNCTION public.mutirao_contratos_sem_encaminhamento(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mutirao_contratos_sem_encaminhamento(integer, integer) TO authenticated;
