-- ============================================================================
-- SCHEMA DO BANCO DE DADOS NO SUPABASE (PostgreSQL + RLS)
-- Cole este script no SQL Editor do seu projeto Supabase e clique em "Run".
-- ============================================================================

-- 1. Tabela de configurações da pesquisa
CREATE TABLE IF NOT EXISTS public.configuracoes (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

INSERT INTO public.configuracoes (chave, valor) VALUES
  ('proximo_codigo_seq', '1'),
  ('tcle_versao', 'v1.0'),
  ('srq_ponto_corte', '8'),
  ('mos_regra_faltantes', 'incompleto')
ON CONFLICT (chave) DO NOTHING;

-- 2. Tabela principal de participantes (respostas em JSONB + colunas de controle/escores)
CREATE TABLE IF NOT EXISTS public.participantes (
  codigo TEXT PRIMARY KEY,
  modo_teste BOOLEAN NOT NULL DEFAULT FALSE,
  situacao TEXT NOT NULL DEFAULT 'PRE_CADASTRADO',
  etapa_atual TEXT NOT NULL DEFAULT 'TCLE',
  data_aplicacao TEXT,
  forma_aplicacao TEXT,
  ultima_atualizacao TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  respostas JSONB NOT NULL DEFAULT '{}'::jsonb,
  escores JSONB NOT NULL DEFAULT '{}'::jsonb,
  encaminhamento_tipo TEXT,
  encaminhamento_outro TEXT,
  observacoes_pesquisador TEXT
);

-- 3. Tabela separada para registros de aceite do TCLE (sem nome)
CREATE TABLE IF NOT EXISTS public.tcle_registros (
  id BIGSERIAL PRIMARY KEY,
  codigo TEXT NOT NULL,
  aceite TEXT NOT NULL DEFAULT 'Aceito',
  data_hora TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  versao_tcle TEXT NOT NULL DEFAULT 'v1.0',
  leitura_assistida_confirmada BOOLEAN NOT NULL DEFAULT FALSE,
  modo_teste BOOLEAN NOT NULL DEFAULT FALSE
);

-- 4. Tabela de retiradas de consentimento
CREATE TABLE IF NOT EXISTS public.retiradas (
  id BIGSERIAL PRIMARY KEY,
  codigo TEXT NOT NULL,
  data_hora_retirada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  modo_teste BOOLEAN NOT NULL DEFAULT FALSE
);

-- ============================================================================
-- SEGURANÇA: ROW LEVEL SECURITY (RLS)
-- Participantes anônimos NÃO podem listar ou ler respostas do banco.
-- Apenas o pesquisador autenticado (authenticated) tem acesso completo.
-- ============================================================================
ALTER TABLE public.configuracoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tcle_registros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retiradas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Pesquisador leitura total config" ON public.configuracoes;
CREATE POLICY "Pesquisador leitura total config" ON public.configuracoes
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Pesquisador acesso total participantes" ON public.participantes;
CREATE POLICY "Pesquisador acesso total participantes" ON public.participantes
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Pesquisador acesso total tcle" ON public.tcle_registros;
CREATE POLICY "Pesquisador acesso total tcle" ON public.tcle_registros
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Pesquisador acesso total retiradas" ON public.retiradas;
CREATE POLICY "Pesquisador acesso total retiradas" ON public.retiradas
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ============================================================================
-- FUNÇÕES RPC SEGURAS PARA A COLETA ANÔNIMA (EXECUÇÃO CONTROLADA)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.gerar_proximo_codigo()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  seq INT;
  novo_codigo TEXT;
BEGIN
  SELECT COALESCE(valor::INT, 1) INTO seq
  FROM public.configuracoes
  WHERE chave = 'proximo_codigo_seq'
  FOR UPDATE;

  LOOP
    novo_codigo := 'P' || LPAD(seq::TEXT, 3, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.participantes WHERE codigo = novo_codigo);
    seq := seq + 1;
  END LOOP;

  UPDATE public.configuracoes
  SET valor = (seq + 1)::TEXT
  WHERE chave = 'proximo_codigo_seq';

  RETURN novo_codigo;
END;
$$;

CREATE OR REPLACE FUNCTION public.registrar_aceite_tcle(
  p_versao_tcle TEXT,
  p_leitura_assistida BOOLEAN,
  p_modo_teste BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_codigo TEXT;
  v_agora TIMESTAMPTZ := NOW();
BEGIN
  v_codigo := public.gerar_proximo_codigo();

  INSERT INTO public.tcle_registros (codigo, aceite, data_hora, versao_tcle, leitura_assistida_confirmada, modo_teste)
  VALUES (v_codigo, 'Aceito', v_agora, COALESCE(p_versao_tcle, 'v1.0'), COALESCE(p_leitura_assistida, FALSE), COALESCE(p_modo_teste, FALSE));

  INSERT INTO public.participantes (codigo, modo_teste, situacao, etapa_atual, ultima_atualizacao)
  VALUES (v_codigo, COALESCE(p_modo_teste, FALSE), 'TCLE_ACEITO', 'DADOS_APLICACAO', v_agora);

  RETURN jsonb_build_object('codigo', v_codigo, 'data_hora', v_agora);
END;
$$;

CREATE OR REPLACE FUNCTION public.salvar_progresso_participante(
  p_codigo TEXT,
  p_situacao TEXT,
  p_etapa_atual TEXT,
  p_data_aplicacao TEXT,
  p_forma_aplicacao TEXT,
  p_respostas JSONB,
  p_escores JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.participantes
  SET
    situacao = COALESCE(p_situacao, situacao),
    etapa_atual = COALESCE(p_etapa_atual, etapa_atual),
    data_aplicacao = COALESCE(p_data_aplicacao, data_aplicacao),
    forma_aplicacao = COALESCE(p_forma_aplicacao, forma_aplicacao),
    respostas = COALESCE(p_respostas, respostas),
    escores = COALESCE(p_escores, escores),
    ultima_atualizacao = NOW()
  WHERE codigo = UPPER(TRIM(p_codigo))
    AND situacao <> 'RETIRADO';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('sucesso', false, 'mensagem', 'Código não encontrado ou já retirado.');
  END IF;

  RETURN jsonb_build_object('sucesso', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.verificar_codigo_retomar(p_codigo TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_row public.participantes%ROWTYPE;
BEGIN
  SELECT * INTO v_row
  FROM public.participantes
  WHERE codigo = UPPER(TRIM(p_codigo));

  IF NOT FOUND THEN
    RETURN jsonb_build_object('encontrado', false, 'mensagem', 'Código não encontrado.');
  END IF;

  IF v_row.situacao = 'RETIRADO' THEN
    RETURN jsonb_build_object('encontrado', false, 'mensagem', 'Os dados deste código foram retirados a pedido do participante.');
  END IF;

  IF v_row.situacao = 'CONCLUIDO' THEN
    RETURN jsonb_build_object('encontrado', false, 'mensagem', 'Esta aplicação já foi concluída.');
  END IF;

  RETURN jsonb_build_object(
    'encontrado', true,
    'codigo', v_row.codigo,
    'situacao', v_row.situacao,
    'etapa_atual', v_row.etapa_atual,
    'data_aplicacao', v_row.data_aplicacao,
    'forma_aplicacao', v_row.forma_aplicacao,
    'respostas', v_row.respostas
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.registrar_aceite_tcle(TEXT, BOOLEAN, BOOLEAN) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.salvar_progresso_participante(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verificar_codigo_retomar(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gerar_proximo_codigo() TO authenticated;
