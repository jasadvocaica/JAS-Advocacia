-- =====================================================================
-- Juris One — Fase 2: Central Pré-processual e Operação Escritório em Dia
--
-- Migração ESTRITAMENTE ADITIVA:
--   * não altera nem remove colunas, dados ou políticas existentes;
--   * apenas cria tabelas novas, funções novas e UMA coluna opcional
--     (controladoria_itens.caso_id) para ligar tarefas aos casos.
-- Pode ser reaplicada: usa IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Casos contratados (pré-processual)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.casos_juridicos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID NOT NULL REFERENCES public.clientes(id) ON DELETE RESTRICT,
  contrato_id UUID REFERENCES public.honorarios_contratos(id) ON DELETE SET NULL,
  atendimento_id UUID REFERENCES public.cliente_atendimentos(id) ON DELETE SET NULL,
  servico_id UUID REFERENCES public.catalogo_servicos(id) ON DELETE SET NULL,
  processo_id UUID REFERENCES public.processos(id) ON DELETE SET NULL,

  titulo TEXT NOT NULL,
  area TEXT NOT NULL,
  tipo_acao TEXT NOT NULL,
  data_contratacao DATE NOT NULL,
  responsavel_id UUID REFERENCES public.profiles(id),

  etapa TEXT NOT NULL DEFAULT 'contrato_fechado',
  motivo_pendencia TEXT,
  pendencia_origem TEXT,
  documentos_faltantes TEXT,
  ultimo_contato DATE,
  proxima_providencia TEXT,
  data_acompanhamento DATE,
  prazo_interno DATE,
  risco_juridico BOOLEAN NOT NULL DEFAULT false,
  riscos TEXT,
  justificativa_suspensao TEXT,
  motivo_encerramento TEXT,
  protocolado_em DATE,
  protocolo_numero TEXT,
  observacoes TEXT,

  criado_por UUID DEFAULT auth.uid(),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_por UUID,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT casos_etapa_valida CHECK (etapa IN (
    'contrato_fechado','onboarding','documentacao_pendente','analise_juridica',
    'elaboracao','revisao','pronto_protocolo','protocolado','suspenso','encerrado'
  )),
  CONSTRAINT casos_motivo_valido CHECK (motivo_pendencia IS NULL OR motivo_pendencia IN (
    'documentacao_incompleta','cliente_sem_retorno','procuracao_pendente','contrato_pendente_assinatura',
    'laudo_medico_pendente','analise_juridica_pendente','calculos_pendentes','elaboracao_pendente',
    'revisao_pendente','pendencia_administrativa','pendencia_financeira','pendencia_interna',
    'dependencia_terceiros','impedimento_juridico','outros'
  )),
  CONSTRAINT casos_origem_pendencia_valida CHECK (pendencia_origem IS NULL OR pendencia_origem IN ('cliente','escritorio','terceiros')),
  -- Regra central: nenhum caso em andamento fica sem responsável, próxima providência e data de acompanhamento.
  CONSTRAINT casos_em_andamento_completos CHECK (
    etapa IN ('protocolado','encerrado')
    OR (responsavel_id IS NOT NULL
        AND NULLIF(btrim(proxima_providencia), '') IS NOT NULL
        AND data_acompanhamento IS NOT NULL)
  ),
  CONSTRAINT casos_suspensao_justificada CHECK (etapa <> 'suspenso' OR NULLIF(btrim(justificativa_suspensao), '') IS NOT NULL),
  CONSTRAINT casos_encerramento_justificado CHECK (etapa <> 'encerrado' OR NULLIF(btrim(motivo_encerramento), '') IS NOT NULL),
  CONSTRAINT casos_protocolo_datado CHECK (etapa <> 'protocolado' OR protocolado_em IS NOT NULL),
  CONSTRAINT casos_outros_motivo_explicado CHECK (motivo_pendencia IS DISTINCT FROM 'outros' OR NULLIF(btrim(observacoes), '') IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_casos_cliente ON public.casos_juridicos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_casos_responsavel ON public.casos_juridicos(responsavel_id);
CREATE INDEX IF NOT EXISTS idx_casos_etapa ON public.casos_juridicos(etapa);
CREATE INDEX IF NOT EXISTS idx_casos_acompanhamento ON public.casos_juridicos(data_acompanhamento)
  WHERE etapa NOT IN ('protocolado','encerrado');
CREATE INDEX IF NOT EXISTS idx_casos_contrato ON public.casos_juridicos(contrato_id);
-- Um processo só pode nascer de um caso (evita duplicidade na conversão).
CREATE UNIQUE INDEX IF NOT EXISTS uq_casos_processo ON public.casos_juridicos(processo_id) WHERE processo_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- 2. Checklist do caso (copiado do catálogo de serviços ou manual)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.casos_checklist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caso_id UUID NOT NULL REFERENCES public.casos_juridicos(id) ON DELETE CASCADE,
  descricao TEXT NOT NULL CHECK (NULLIF(btrim(descricao), '') IS NOT NULL),
  obrigatorio BOOLEAN NOT NULL DEFAULT true,
  ordem INTEGER NOT NULL DEFAULT 0,
  concluido BOOLEAN NOT NULL DEFAULT false,
  concluido_em TIMESTAMPTZ,
  concluido_por UUID,
  origem_documento_id UUID REFERENCES public.catalogo_servico_documentos(id) ON DELETE SET NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_casos_checklist_caso ON public.casos_checklist(caso_id, ordem);

-- ---------------------------------------------------------------------
-- 3. Histórico imutável do caso
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.casos_historico (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caso_id UUID NOT NULL REFERENCES public.casos_juridicos(id) ON DELETE CASCADE,
  autor_id UUID DEFAULT auth.uid(),
  tipo TEXT NOT NULL CHECK (tipo IN ('criacao','etapa','responsavel','atualizacao','nota','contato','protocolo','checklist')),
  descricao TEXT NOT NULL,
  dados JSONB NOT NULL DEFAULT '{}'::jsonb,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_casos_historico_caso ON public.casos_historico(caso_id, criado_em DESC);

-- ---------------------------------------------------------------------
-- 4. Tarefas ligadas ao caso (central de tarefas existente)
-- ---------------------------------------------------------------------
ALTER TABLE public.controladoria_itens
  ADD COLUMN IF NOT EXISTS caso_id UUID REFERENCES public.casos_juridicos(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_controladoria_itens_caso ON public.controladoria_itens(caso_id) WHERE caso_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- 5. Triggers: carimbo de atualização e histórico automático
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.casos_juridicos_carimbar()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.atualizado_em := now();
  NEW.atualizado_por := auth.uid();
  IF TG_OP = 'UPDATE' THEN
    NEW.criado_por := OLD.criado_por;
    NEW.criado_em := OLD.criado_em;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_casos_juridicos_carimbar ON public.casos_juridicos;
CREATE TRIGGER trg_casos_juridicos_carimbar
  BEFORE INSERT OR UPDATE ON public.casos_juridicos
  FOR EACH ROW EXECUTE FUNCTION public.casos_juridicos_carimbar();

CREATE OR REPLACE FUNCTION public.casos_juridicos_historico()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_campos TEXT[] := ARRAY[]::TEXT[];
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.casos_historico (caso_id, autor_id, tipo, descricao, dados)
    VALUES (NEW.id, auth.uid(), 'criacao', 'Caso registrado na etapa ' || NEW.etapa,
            jsonb_build_object('etapa', NEW.etapa, 'responsavel_id', NEW.responsavel_id));
    RETURN NEW;
  END IF;

  IF NEW.etapa IS DISTINCT FROM OLD.etapa THEN
    INSERT INTO public.casos_historico (caso_id, autor_id, tipo, descricao, dados)
    VALUES (NEW.id, auth.uid(), 'etapa', 'Etapa: ' || OLD.etapa || ' → ' || NEW.etapa,
            jsonb_build_object('de', OLD.etapa, 'para', NEW.etapa));
  END IF;

  IF NEW.responsavel_id IS DISTINCT FROM OLD.responsavel_id THEN
    INSERT INTO public.casos_historico (caso_id, autor_id, tipo, descricao, dados)
    VALUES (NEW.id, auth.uid(), 'responsavel', 'Responsável alterado',
            jsonb_build_object('de', OLD.responsavel_id, 'para', NEW.responsavel_id));
  END IF;

  IF NEW.proxima_providencia IS DISTINCT FROM OLD.proxima_providencia THEN v_campos := array_append(v_campos, 'próxima providência'::text); END IF;
  IF NEW.data_acompanhamento IS DISTINCT FROM OLD.data_acompanhamento THEN v_campos := array_append(v_campos, 'data de acompanhamento'::text); END IF;
  IF NEW.motivo_pendencia IS DISTINCT FROM OLD.motivo_pendencia THEN v_campos := array_append(v_campos, 'motivo da pendência'::text); END IF;
  IF NEW.pendencia_origem IS DISTINCT FROM OLD.pendencia_origem THEN v_campos := array_append(v_campos, 'origem da pendência'::text); END IF;
  IF NEW.documentos_faltantes IS DISTINCT FROM OLD.documentos_faltantes THEN v_campos := array_append(v_campos, 'documentos faltantes'::text); END IF;
  IF NEW.prazo_interno IS DISTINCT FROM OLD.prazo_interno THEN v_campos := array_append(v_campos, 'prazo interno'::text); END IF;
  IF NEW.riscos IS DISTINCT FROM OLD.riscos OR NEW.risco_juridico IS DISTINCT FROM OLD.risco_juridico THEN v_campos := array_append(v_campos, 'riscos'::text); END IF;
  IF NEW.ultimo_contato IS DISTINCT FROM OLD.ultimo_contato THEN v_campos := array_append(v_campos, 'último contato'::text); END IF;

  IF array_length(v_campos, 1) > 0 THEN
    INSERT INTO public.casos_historico (caso_id, autor_id, tipo, descricao, dados)
    VALUES (NEW.id, auth.uid(), 'atualizacao', 'Atualizado: ' || array_to_string(v_campos, ', '),
            jsonb_build_object('campos', to_jsonb(v_campos),
                               'proxima_providencia', NEW.proxima_providencia,
                               'data_acompanhamento', NEW.data_acompanhamento));
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_casos_juridicos_historico ON public.casos_juridicos;
CREATE TRIGGER trg_casos_juridicos_historico
  AFTER INSERT OR UPDATE ON public.casos_juridicos
  FOR EACH ROW EXECUTE FUNCTION public.casos_juridicos_historico();

CREATE OR REPLACE FUNCTION public.casos_checklist_carimbar()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.concluido AND NOT COALESCE(OLD.concluido, false) THEN
    NEW.concluido_em := now();
    NEW.concluido_por := auth.uid();
  ELSIF NOT NEW.concluido THEN
    NEW.concluido_em := NULL;
    NEW.concluido_por := NULL;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.concluido IS DISTINCT FROM OLD.concluido THEN
    INSERT INTO public.casos_historico (caso_id, autor_id, tipo, descricao)
    VALUES (NEW.caso_id, auth.uid(), 'checklist',
            CASE WHEN NEW.concluido THEN 'Item concluído: ' ELSE 'Item reaberto: ' END || NEW.descricao);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_casos_checklist_carimbar ON public.casos_checklist;
CREATE TRIGGER trg_casos_checklist_carimbar
  BEFORE INSERT OR UPDATE ON public.casos_checklist
  FOR EACH ROW EXECUTE FUNCTION public.casos_checklist_carimbar();

-- ---------------------------------------------------------------------
-- 6. Permissões (RLS)
--    Ver casos: equipe interna ativa com acesso a Clientes, Processos ou Controladoria.
--    Criar/editar: permissão de criar/editar em Clientes ou Controladoria.
--    Excluir: somente gestora.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pode_acessar_casos(_uid UUID, _acao public.acao_permissao)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _uid IS NOT NULL AND (
    public.is_gestor(_uid)
    OR (public.is_interno_ativo(_uid) AND (
          public.has_permission(_uid, 'clientes'::public.modulo, _acao)
       OR public.has_permission(_uid, 'controladoria'::public.modulo, _acao)
       OR (_acao = 'visualizar'::public.acao_permissao
           AND public.has_permission(_uid, 'processos'::public.modulo, 'visualizar'::public.acao_permissao))
    ))
  )
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.casos_juridicos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.casos_checklist TO authenticated;
GRANT SELECT, INSERT ON public.casos_historico TO authenticated;
GRANT ALL ON public.casos_juridicos, public.casos_checklist, public.casos_historico TO service_role;

ALTER TABLE public.casos_juridicos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.casos_checklist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.casos_historico ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS casos_select ON public.casos_juridicos;
CREATE POLICY casos_select ON public.casos_juridicos FOR SELECT TO authenticated
  USING (public.pode_acessar_casos(auth.uid(), 'visualizar'));
DROP POLICY IF EXISTS casos_insert ON public.casos_juridicos;
CREATE POLICY casos_insert ON public.casos_juridicos FOR INSERT TO authenticated
  WITH CHECK (public.pode_acessar_casos(auth.uid(), 'criar'));
DROP POLICY IF EXISTS casos_update ON public.casos_juridicos;
CREATE POLICY casos_update ON public.casos_juridicos FOR UPDATE TO authenticated
  USING (public.pode_acessar_casos(auth.uid(), 'editar'))
  WITH CHECK (public.pode_acessar_casos(auth.uid(), 'editar'));
DROP POLICY IF EXISTS casos_delete ON public.casos_juridicos;
CREATE POLICY casos_delete ON public.casos_juridicos FOR DELETE TO authenticated
  USING (public.is_gestor(auth.uid()));

DROP POLICY IF EXISTS casos_checklist_select ON public.casos_checklist;
CREATE POLICY casos_checklist_select ON public.casos_checklist FOR SELECT TO authenticated
  USING (public.pode_acessar_casos(auth.uid(), 'visualizar'));
DROP POLICY IF EXISTS casos_checklist_write ON public.casos_checklist;
CREATE POLICY casos_checklist_write ON public.casos_checklist FOR ALL TO authenticated
  USING (public.pode_acessar_casos(auth.uid(), 'editar'))
  WITH CHECK (public.pode_acessar_casos(auth.uid(), 'editar'));

DROP POLICY IF EXISTS casos_historico_select ON public.casos_historico;
CREATE POLICY casos_historico_select ON public.casos_historico FOR SELECT TO authenticated
  USING (public.pode_acessar_casos(auth.uid(), 'visualizar'));
-- Usuários só acrescentam notas/contatos próprios; o restante vem dos gatilhos. Sem UPDATE/DELETE: histórico imutável.
DROP POLICY IF EXISTS casos_historico_insert_nota ON public.casos_historico;
CREATE POLICY casos_historico_insert_nota ON public.casos_historico FOR INSERT TO authenticated
  WITH CHECK (tipo IN ('nota','contato') AND autor_id = auth.uid() AND public.pode_acessar_casos(auth.uid(), 'visualizar'));

-- ---------------------------------------------------------------------
-- 7. Gerar checklist a partir do catálogo de serviços (idempotente)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.casos_aplicar_checklist_servico(_caso_id UUID)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_servico UUID;
  v_qtd integer;
BEGIN
  IF NOT public.pode_acessar_casos(auth.uid(), 'editar') THEN
    RAISE EXCEPTION 'Sem permissão para editar casos' USING ERRCODE = '42501';
  END IF;
  SELECT servico_id INTO v_servico FROM public.casos_juridicos WHERE id = _caso_id;
  IF v_servico IS NULL THEN RETURN 0; END IF;

  INSERT INTO public.casos_checklist (caso_id, descricao, obrigatorio, ordem, origem_documento_id)
  SELECT _caso_id, d.nome, d.obrigatorio, d.ordem, d.id
  FROM public.catalogo_servico_documentos d
  WHERE d.servico_id = v_servico
    AND NOT EXISTS (SELECT 1 FROM public.casos_checklist c
                    WHERE c.caso_id = _caso_id AND c.origem_documento_id = d.id);
  GET DIAGNOSTICS v_qtd = ROW_COUNT;
  RETURN v_qtd;
END $$;

-- ---------------------------------------------------------------------
-- 8. Protocolar: converte o caso em acompanhamento processual sem duplicar
--    Reaproveita processo existente (por id ou número) do mesmo cliente.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protocolar_caso(
  _caso_id UUID,
  _numero TEXT,
  _tipo TEXT DEFAULT 'judicial',
  _protocolado_em DATE DEFAULT CURRENT_DATE,
  _processo_id UUID DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_caso public.casos_juridicos%ROWTYPE;
  v_proc_cliente UUID;
  v_proc UUID := _processo_id;
  v_numero TEXT := NULLIF(btrim(COALESCE(_numero, '')), '');
  v_limpo TEXT;
BEGIN
  IF NOT public.pode_acessar_casos(v_uid, 'editar') THEN
    RAISE EXCEPTION 'Sem permissão para protocolar casos' USING ERRCODE = '42501';
  END IF;
  IF _tipo NOT IN ('judicial','administrativo') THEN
    RAISE EXCEPTION 'Tipo de protocolo inválido: %', _tipo USING ERRCODE = '22023';
  END IF;
  IF v_numero IS NULL AND v_proc IS NULL THEN
    RAISE EXCEPTION 'Informe o número do processo/protocolo ou selecione um processo existente' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_caso FROM public.casos_juridicos WHERE id = _caso_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Caso não encontrado' USING ERRCODE = 'P0002'; END IF;

  -- Idempotência: caso já ligado a um processo.
  IF v_caso.processo_id IS NOT NULL THEN
    RETURN v_caso.processo_id;
  END IF;

  v_limpo := NULLIF(regexp_replace(COALESCE(v_numero, ''), '\D', '', 'g'), '');

  IF v_proc IS NULL AND v_limpo IS NOT NULL THEN
    SELECT id INTO v_proc FROM public.processos
    WHERE numero_cnj_limpo = v_limpo OR numero_cnj = v_numero
    ORDER BY (cliente_id = v_caso.cliente_id) DESC, criado_em ASC
    LIMIT 1;
  END IF;

  IF v_proc IS NOT NULL THEN
    SELECT cliente_id INTO v_proc_cliente FROM public.processos WHERE id = v_proc;
    IF NOT FOUND THEN RAISE EXCEPTION 'Processo não encontrado' USING ERRCODE = 'P0002'; END IF;
    IF v_proc_cliente IS DISTINCT FROM v_caso.cliente_id THEN
      RAISE EXCEPTION 'O processo % pertence a outro cliente. Verifique antes de vincular.', COALESCE(v_numero, v_proc::text)
        USING ERRCODE = '23514';
    END IF;
    IF EXISTS (SELECT 1 FROM public.casos_juridicos WHERE processo_id = v_proc AND id <> _caso_id) THEN
      RAISE EXCEPTION 'Este processo já está vinculado a outro caso' USING ERRCODE = '23505';
    END IF;
  ELSE
    INSERT INTO public.processos (cliente_id, numero_cnj, numero_cnj_limpo, tipo, area_direito, tipo_acao,
                                  responsavel_id, data_distribuicao, criado_por)
    VALUES (v_caso.cliente_id, v_numero, v_limpo, _tipo::public.tipo_processo, v_caso.area, v_caso.tipo_acao,
            v_caso.responsavel_id, _protocolado_em, v_uid)
    RETURNING id INTO v_proc;
  END IF;

  UPDATE public.casos_juridicos
  SET etapa = 'protocolado',
      processo_id = v_proc,
      protocolado_em = COALESCE(_protocolado_em, CURRENT_DATE),
      protocolo_numero = COALESCE(v_numero, protocolo_numero),
      motivo_pendencia = NULL,
      pendencia_origem = NULL
  WHERE id = _caso_id;

  INSERT INTO public.casos_historico (caso_id, autor_id, tipo, descricao, dados)
  VALUES (_caso_id, v_uid, 'protocolo',
          'Protocolo ' || _tipo || ' confirmado' || COALESCE(' — ' || v_numero, ''),
          jsonb_build_object('processo_id', v_proc, 'numero', v_numero, 'tipo', _tipo, 'data', _protocolado_em));

  -- Tarefas do caso passam a apontar também para o processo.
  UPDATE public.controladoria_itens SET processo_id = v_proc
  WHERE caso_id = _caso_id AND processo_id IS NULL;

  RETURN v_proc;
END $$;

-- ---------------------------------------------------------------------
-- 9. Operação Escritório em Dia (mutirão de conferência de cadastros)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mutirao_conferencias (
  cliente_id UUID PRIMARY KEY REFERENCES public.clientes(id) ON DELETE CASCADE,
  situacao TEXT NOT NULL DEFAULT 'nao_conferido'
    CHECK (situacao IN ('nao_conferido','em_conferencia','regularizado','pendencia','aguardando_gestora')),
  conferente_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  lote TEXT,
  observacao TEXT,
  regularizado_em TIMESTAMPTZ,
  regularizado_por UUID,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_por UUID,
  CONSTRAINT mutirao_pendencia_descrita CHECK (
    situacao NOT IN ('pendencia','aguardando_gestora') OR NULLIF(btrim(observacao), '') IS NOT NULL
  )
);
CREATE INDEX IF NOT EXISTS idx_mutirao_situacao ON public.mutirao_conferencias(situacao);
CREATE INDEX IF NOT EXISTS idx_mutirao_conferente ON public.mutirao_conferencias(conferente_id);

CREATE TABLE IF NOT EXISTS public.mutirao_eventos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  autor_id UUID DEFAULT auth.uid(),
  situacao_anterior TEXT,
  situacao_nova TEXT,
  conferente_id UUID,
  lote TEXT,
  observacao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mutirao_eventos_cliente ON public.mutirao_eventos(cliente_id, criado_em DESC);

GRANT SELECT ON public.mutirao_conferencias, public.mutirao_eventos TO authenticated;
GRANT ALL ON public.mutirao_conferencias, public.mutirao_eventos TO service_role;
ALTER TABLE public.mutirao_conferencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mutirao_eventos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS mutirao_select ON public.mutirao_conferencias;
CREATE POLICY mutirao_select ON public.mutirao_conferencias FOR SELECT TO authenticated
  USING (public.is_interno_ativo(auth.uid()) AND public.has_permission(auth.uid(), 'clientes'::public.modulo, 'visualizar'::public.acao_permissao));
DROP POLICY IF EXISTS mutirao_eventos_select ON public.mutirao_eventos;
CREATE POLICY mutirao_eventos_select ON public.mutirao_eventos FOR SELECT TO authenticated
  USING (public.is_interno_ativo(auth.uid()) AND public.has_permission(auth.uid(), 'clientes'::public.modulo, 'visualizar'::public.acao_permissao));
-- Escrita somente pelas funções abaixo (que registram o evento). Sem políticas de escrita direta.

-- Visão de trabalho do mutirão: todo cliente aparece, mesmo sem registro (= não conferido).
-- security_invoker: respeita a RLS de clientes e de mutirao_conferencias de quem consulta.
CREATE OR REPLACE VIEW public.mutirao_clientes WITH (security_invoker = true) AS
SELECT c.id AS cliente_id, c.nome, c.cpf_cnpj, COALESCE(c.ativo, true) AS ativo,
       COALESCE(m.situacao, 'nao_conferido') AS situacao,
       m.conferente_id, m.lote, m.observacao, m.atualizado_em, m.regularizado_em
FROM public.clientes c
LEFT JOIN public.mutirao_conferencias m ON m.cliente_id = c.id;
GRANT SELECT ON public.mutirao_clientes TO authenticated;

-- Define a situação de auditoria de um cadastro. Abrir/visualizar não altera nada:
-- a mudança exige chamada explícita desta função.
CREATE OR REPLACE FUNCTION public.mutirao_definir_situacao(
  _cliente_id UUID, _situacao TEXT, _observacao TEXT DEFAULT NULL
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_anterior TEXT;
BEGIN
  IF v_uid IS NULL OR NOT (public.is_gestor(v_uid) OR (public.is_interno_ativo(v_uid)
      AND public.has_permission(v_uid, 'clientes'::public.modulo, 'editar'::public.acao_permissao))) THEN
    RAISE EXCEPTION 'Sem permissão para conferir cadastros' USING ERRCODE = '42501';
  END IF;
  IF _situacao NOT IN ('nao_conferido','em_conferencia','regularizado','pendencia','aguardando_gestora') THEN
    RAISE EXCEPTION 'Situação inválida: %', _situacao USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.clientes WHERE id = _cliente_id) THEN
    RAISE EXCEPTION 'Cliente não encontrado' USING ERRCODE = 'P0002';
  END IF;

  SELECT situacao INTO v_anterior FROM public.mutirao_conferencias WHERE cliente_id = _cliente_id FOR UPDATE;

  INSERT INTO public.mutirao_conferencias AS m (cliente_id, situacao, conferente_id, observacao,
      regularizado_em, regularizado_por, atualizado_em, atualizado_por)
  VALUES (_cliente_id, _situacao, v_uid, NULLIF(btrim(COALESCE(_observacao, '')), ''),
      CASE WHEN _situacao = 'regularizado' THEN now() END,
      CASE WHEN _situacao = 'regularizado' THEN v_uid END, now(), v_uid)
  ON CONFLICT (cliente_id) DO UPDATE SET
      situacao = EXCLUDED.situacao,
      conferente_id = COALESCE(m.conferente_id, EXCLUDED.conferente_id),
      observacao = COALESCE(EXCLUDED.observacao, CASE WHEN EXCLUDED.situacao IN ('pendencia','aguardando_gestora') THEN m.observacao END),
      regularizado_em = EXCLUDED.regularizado_em,
      regularizado_por = EXCLUDED.regularizado_por,
      atualizado_em = now(),
      atualizado_por = v_uid;

  INSERT INTO public.mutirao_eventos (cliente_id, autor_id, situacao_anterior, situacao_nova, observacao)
  VALUES (_cliente_id, v_uid, COALESCE(v_anterior, 'nao_conferido'), _situacao, NULLIF(btrim(COALESCE(_observacao, '')), ''));
END $$;

-- Distribui lotes de conferência (somente gestora). Não altera a situação já registrada.
CREATE OR REPLACE FUNCTION public.mutirao_distribuir_lote(
  _cliente_ids UUID[], _conferente_id UUID, _lote TEXT DEFAULT NULL
) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_qtd integer;
BEGIN
  IF NOT public.is_gestor(v_uid) THEN
    RAISE EXCEPTION 'Somente a gestão distribui lotes' USING ERRCODE = '42501';
  END IF;
  IF _conferente_id IS NOT NULL AND NOT public.is_interno_ativo(_conferente_id) THEN
    RAISE EXCEPTION 'Colaboradora inválida ou inativa' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.mutirao_conferencias AS m (cliente_id, conferente_id, lote, atualizado_em, atualizado_por)
  SELECT c.id, _conferente_id, NULLIF(btrim(COALESCE(_lote, '')), ''), now(), v_uid
  FROM public.clientes c WHERE c.id = ANY(_cliente_ids)
  ON CONFLICT (cliente_id) DO UPDATE SET
    conferente_id = EXCLUDED.conferente_id,
    lote = COALESCE(EXCLUDED.lote, m.lote),
    atualizado_em = now(), atualizado_por = v_uid;
  GET DIAGNOSTICS v_qtd = ROW_COUNT;

  INSERT INTO public.mutirao_eventos (cliente_id, autor_id, conferente_id, lote, observacao)
  SELECT c.id, v_uid, _conferente_id, NULLIF(btrim(COALESCE(_lote, '')), ''), 'Distribuição de lote'
  FROM public.clientes c WHERE c.id = ANY(_cliente_ids);
  RETURN v_qtd;
END $$;

-- Indicadores do mutirão. Retorna apenas contagens agregadas (sem dados pessoais).
-- Critérios documentados em docs/DATABASE.md.
CREATE OR REPLACE FUNCTION public.mutirao_indicadores()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.is_interno_ativo(v_uid) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
  END IF;

  WITH cli AS (
    SELECT c.id, COALESCE(m.situacao, 'nao_conferido') AS situacao, m.conferente_id
    FROM public.clientes c
    LEFT JOIN public.mutirao_conferencias m ON m.cliente_id = c.id
    WHERE COALESCE(c.ativo, true)
  ), casos_ativos AS (
    SELECT * FROM public.casos_juridicos WHERE etapa NOT IN ('protocolado','encerrado')
  ), contratos AS (
    SELECT h.id, h.processo_id FROM public.honorarios_contratos h
    WHERE COALESCE(h.status, '') NOT IN ('cancelado','encerrado','rescindido')
  ), por_conferente AS (
    SELECT conferente_id,
           count(*) AS total,
           count(*) FILTER (WHERE situacao = 'regularizado') AS regularizados,
           count(*) FILTER (WHERE situacao IN ('pendencia','aguardando_gestora')) AS com_pendencia
    FROM cli WHERE conferente_id IS NOT NULL GROUP BY conferente_id
  )
  SELECT jsonb_build_object(
    'total_clientes', (SELECT count(*) FROM cli),
    'nao_conferido', (SELECT count(*) FROM cli WHERE situacao = 'nao_conferido'),
    'em_conferencia', (SELECT count(*) FROM cli WHERE situacao = 'em_conferencia'),
    'regularizado', (SELECT count(*) FROM cli WHERE situacao = 'regularizado'),
    'pendencia', (SELECT count(*) FROM cli WHERE situacao = 'pendencia'),
    'aguardando_gestora', (SELECT count(*) FROM cli WHERE situacao = 'aguardando_gestora'),
    'sem_conferente', (SELECT count(*) FROM cli WHERE conferente_id IS NULL AND situacao <> 'regularizado'),
    'contratos_identificados', (SELECT count(*) FROM contratos),
    'contratos_sem_encaminhamento', (SELECT count(*) FROM contratos k
        WHERE k.processo_id IS NULL
          AND NOT EXISTS (SELECT 1 FROM public.casos_juridicos cj WHERE cj.contrato_id = k.id)),
    'casos_total', (SELECT count(*) FROM public.casos_juridicos),
    'casos_ativos', (SELECT count(*) FROM casos_ativos),
    'casos_documentacao_pendente', (SELECT count(*) FROM casos_ativos
        WHERE etapa = 'documentacao_pendente' OR motivo_pendencia = 'documentacao_incompleta'),
    'casos_sem_responsavel', (SELECT count(*) FROM casos_ativos WHERE responsavel_id IS NULL),
    'casos_sem_atualizacao', (SELECT count(*) FROM casos_ativos WHERE atualizado_em < now() - interval '7 days'),
    'casos_acompanhamento_vencido', (SELECT count(*) FROM casos_ativos WHERE data_acompanhamento < CURRENT_DATE),
    'casos_risco', (SELECT count(*) FROM casos_ativos WHERE risco_juridico),
    'casos_prontos_protocolo', (SELECT count(*) FROM casos_ativos WHERE etapa = 'pronto_protocolo'),
    'casos_protocolados', (SELECT count(*) FROM public.casos_juridicos WHERE etapa = 'protocolado'),
    'percentual_regularizacao', (SELECT CASE WHEN count(*) = 0 THEN 0
        ELSE round(100.0 * count(*) FILTER (WHERE situacao = 'regularizado') / count(*), 1) END FROM cli),
    'por_conferente', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'conferente_id', conferente_id, 'total', total,
        'regularizados', regularizados, 'com_pendencia', com_pendencia) ORDER BY total DESC)
        FROM por_conferente), '[]'::jsonb),
    'gerado_em', now()
  ) INTO v;
  RETURN v;
END $$;

REVOKE ALL ON FUNCTION public.mutirao_definir_situacao(UUID, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mutirao_distribuir_lote(UUID[], UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mutirao_indicadores() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.protocolar_caso(UUID, TEXT, TEXT, DATE, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.casos_aplicar_checklist_servico(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mutirao_definir_situacao(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mutirao_distribuir_lote(UUID[], UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mutirao_indicadores() TO authenticated;
GRANT EXECUTE ON FUNCTION public.protocolar_caso(UUID, TEXT, TEXT, DATE, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.casos_aplicar_checklist_servico(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pode_acessar_casos(UUID, public.acao_permissao) TO authenticated;
