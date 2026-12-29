-- =====================================================================
-- Agente de atendimento: configuração (com histórico) e gasto de IA.
-- Aditiva e reaplicável. Não toca em tabela existente e não guarda conversa nem dado de cliente.
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.agente_atendimento_config (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  config jsonb NOT NULL CHECK (jsonb_typeof(config) = 'object'),
  criado_por uuid,
  criado_em timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.agente_atendimento_config IS 'Cada linha é uma versão inteira; vale a de maior id. Escrita só pela função agente-atendimento.';

CREATE TABLE IF NOT EXISTS public.agente_atendimento_uso (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agente_id text NOT NULL,
  modelo text NOT NULL,
  entrada integer NOT NULL DEFAULT 0 CHECK (entrada >= 0),
  saida integer NOT NULL DEFAULT 0 CHECK (saida >= 0),
  custo_reais numeric(12,6) NOT NULL CHECK (custo_reais >= 0),
  situacao text NOT NULL DEFAULT 'reservado' CHECK (situacao IN ('reservado','ok','falha')),
  usuario_id uuid,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agente_atendimento_uso_mes_idx ON public.agente_atendimento_uso (criado_em, agente_id);

ALTER TABLE public.agente_atendimento_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agente_atendimento_uso ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agente_atendimento_config, public.agente_atendimento_uso FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.agente_atendimento_config, public.agente_atendimento_uso TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.agente_atendimento_config, public.agente_atendimento_uso TO service_role;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'agente_atendimento_config' AND policyname = 'Gestora le configuracao da agente') THEN
    CREATE POLICY "Gestora le configuracao da agente" ON public.agente_atendimento_config FOR SELECT TO authenticated USING (public.is_gestor(auth.uid()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'agente_atendimento_uso' AND policyname = 'Gestora le gasto da agente') THEN
    CREATE POLICY "Gestora le gasto da agente" ON public.agente_atendimento_uso FOR SELECT TO authenticated USING (public.is_gestor(auth.uid()));
  END IF;
END $$;

-- O mês vira à meia-noite de Brasília.
CREATE OR REPLACE FUNCTION public.agente_atendimento_gasto_mes(_agente text DEFAULT NULL)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(sum(custo_reais), 0) FROM public.agente_atendimento_uso
  WHERE criado_em >= date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'
    AND (_agente IS NULL OR agente_id = _agente);
$$;

-- Reserva o custo máximo antes da chamada. Devolve NULL quando passaria do limite do mês.
CREATE OR REPLACE FUNCTION public.agente_atendimento_reservar(_usuario uuid, _agente text, _modelo text, _custo_max numeric, _teto numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  IF _custo_max IS NULL OR _custo_max < 0 OR _teto IS NULL OR _teto <= 0 THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('agente_atendimento:' || _agente, 0));
  IF public.agente_atendimento_gasto_mes(_agente) + _custo_max > _teto THEN RETURN NULL; END IF;
  INSERT INTO public.agente_atendimento_uso(agente_id, modelo, custo_reais, usuario_id) VALUES (_agente, _modelo, _custo_max, _usuario) RETURNING id INTO v_id;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.agente_atendimento_confirmar(_id uuid, _entrada integer, _saida integer, _custo numeric, _situacao text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.agente_atendimento_uso SET entrada = _entrada, saida = _saida, custo_reais = _custo, situacao = _situacao
  WHERE id = _id AND situacao = 'reservado';
  RETURN FOUND;
END $$;

REVOKE ALL ON FUNCTION public.agente_atendimento_gasto_mes(text), public.agente_atendimento_reservar(uuid, text, text, numeric, numeric),
  public.agente_atendimento_confirmar(uuid, integer, integer, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agente_atendimento_gasto_mes(text), public.agente_atendimento_reservar(uuid, text, text, numeric, numeric),
  public.agente_atendimento_confirmar(uuid, integer, integer, numeric, text) TO service_role;
