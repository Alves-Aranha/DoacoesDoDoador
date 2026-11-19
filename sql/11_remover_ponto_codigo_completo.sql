-- =====================================================================
-- 11_remover_ponto_codigo_completo.sql
-- Objetivo: normalizar o campo "codigo_completo" da tabela "itens",
-- removendo o "." (ponto). Ex: "99999.999" -> "99999999".
-- Também normaliza as cópias do código nas tabelas filhas
-- (movimentacoes, itens_doacao) para manter consistência.
--
-- Como usar: rode TODO o script no SQL Editor do Supabase.
-- Idempotente: pode rodar mais de uma vez sem efeito colateral.
--
-- NOTA: usa ::TEXT nas comparações LIKE para funcionar tanto em
-- colunas TEXT quanto INTEGER. Colunas INTEGER nunca contêm ponto,
-- então são apenas diagnosticadas e ignoradas no UPDATE.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0) DIAGNÓSTICO — quantos registros ainda têm ponto (rode antes e depois)
--    ::TEXT garante que funciona em colunas TEXT ou INTEGER.
-- ---------------------------------------------------------------------
SELECT 'itens' AS tabela, count(*) AS com_ponto
FROM itens WHERE codigo_completo::TEXT LIKE '%.%'
UNION ALL
SELECT 'movimentacoes', count(*)
FROM movimentacoes WHERE codigo_completo::TEXT LIKE '%.%'
UNION ALL
SELECT 'itens_doacao.codigo_item', count(*)
FROM itens_doacao WHERE codigo_item::TEXT LIKE '%.%';

-- Tipos reais das colunas (para conferência)
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND ((table_name = 'itens' AND column_name = 'codigo_completo')
    OR (table_name = 'movimentacoes' AND column_name = 'codigo_completo')
    OR (table_name = 'itens_doacao' AND column_name IN ('codigo_item', 'codigo_completo')))
ORDER BY table_name, column_name;

-- Mostra exemplos (até 20) da tabela principal
SELECT codigo_completo::TEXT AS atual,
       REPLACE(codigo_completo::TEXT, '.', '') AS ficara_como
FROM itens
WHERE codigo_completo::TEXT LIKE '%.%'
ORDER BY codigo_completo::TEXT
LIMIT 20;

-- Detecta CONFLITOS: o código limpo já existe (ex. "99999.999" e "99999999")
SELECT i.codigo_completo::TEXT AS atual_com_ponto,
       REPLACE(i.codigo_completo::TEXT, '.', '') AS codigo_limpo,
       EXISTS (
         SELECT 1 FROM itens t2
         WHERE t2.codigo_completo::TEXT = REPLACE(i.codigo_completo::TEXT, '.', '')
       ) AS ja_existe_limpo
FROM itens i
WHERE i.codigo_completo::TEXT LIKE '%.%'
ORDER BY i.codigo_completo::TEXT;

-- ---------------------------------------------------------------------
-- 1) Normaliza tabelas FILHAS primeiro (somente se a coluna for texto)
-- ---------------------------------------------------------------------
DO $$
DECLARE
  v_tipo TEXT;
BEGIN
  -- movimentacoes.codigo_completo
  SELECT data_type INTO v_tipo FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'movimentacoes'
    AND column_name = 'codigo_completo';
  IF v_tipo IN ('text', 'character varying', 'character', 'citext') THEN
    UPDATE movimentacoes
    SET codigo_completo = REPLACE(codigo_completo::TEXT, '.', '')
    WHERE codigo_completo::TEXT LIKE '%.%';
    RAISE NOTICE 'movimentacoes.codigo_completo normalizado (%)', v_tipo;
  ELSE
    RAISE NOTICE 'movimentacoes.codigo_completo é % — não contém ponto, etapa ignorada.', COALESCE(v_tipo, 'inexistente');
  END IF;

  -- itens_doacao.codigo_item
  SELECT data_type INTO v_tipo FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'itens_doacao'
    AND column_name = 'codigo_item';
  IF v_tipo IN ('text', 'character varying', 'character', 'citext') THEN
    UPDATE itens_doacao
    SET codigo_item = REPLACE(codigo_item::TEXT, '.', '')
    WHERE codigo_item::TEXT LIKE '%.%';
    RAISE NOTICE 'itens_doacao.codigo_item normalizado (%)', v_tipo;
  ELSE
    RAISE NOTICE 'itens_doacao.codigo_item é % — não contém ponto, etapa ignorada.', COALESCE(v_tipo, 'inexistente');
  END IF;

  -- itens_doacao.codigo_completo (só se existir e for texto)
  SELECT data_type INTO v_tipo FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'itens_doacao'
    AND column_name = 'codigo_completo';
  IF v_tipo IN ('text', 'character varying', 'character', 'citext') THEN
    UPDATE itens_doacao
    SET codigo_completo = REPLACE(codigo_completo::TEXT, '.', '')
    WHERE codigo_completo::TEXT LIKE '%.%';
    RAISE NOTICE 'itens_doacao.codigo_completo normalizado.';
  ELSE
    RAISE NOTICE 'itens_doacao.codigo_completo é % — etapa ignorada.', COALESCE(v_tipo, 'inexistente');
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 2) Normaliza a tabela PRINCIPAL (itens), sem gerar duplicadas
--    - Atualiza só onde o código limpo AINDA NÃO existe
--    - Só executa se a coluna for texto (INTEGER nunca tem ponto)
-- ---------------------------------------------------------------------
DO $$
DECLARE
  v_tipo TEXT;
BEGIN
  SELECT data_type INTO v_tipo FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'itens'
    AND column_name = 'codigo_completo';
  IF v_tipo IN ('text', 'character varying', 'character', 'citext') THEN
    UPDATE itens
    SET codigo_completo = REPLACE(codigo_completo::TEXT, '.', '')
    WHERE codigo_completo::TEXT LIKE '%.%'
      AND NOT EXISTS (
        SELECT 1 FROM itens t2
        WHERE t2.codigo_completo::TEXT = REPLACE(itens.codigo_completo::TEXT, '.', '')
      );
    RAISE NOTICE 'itens.codigo_completo normalizado.';
  ELSE
    RAISE NOTICE 'itens.codigo_completo é % — verifique o tipo da coluna.', COALESCE(v_tipo, 'inexistente');
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 3) Reporta conflitos restantes para decisão manual
--    (só retorna linhas se houver duplicidade real)
-- ---------------------------------------------------------------------
SELECT i.codigo_completo::TEXT AS manter_ou_mesclar,
       i.nome, i.codigo_base, i.qtde,
       REPLACE(i.codigo_completo::TEXT, '.', '') AS codigo_limpo_conflitante
FROM itens i
WHERE i.codigo_completo::TEXT LIKE '%.%'
  AND EXISTS (
    SELECT 1 FROM itens t2
    WHERE t2.codigo_completo::TEXT = REPLACE(i.codigo_completo::TEXT, '.', '')
  )
ORDER BY i.codigo_completo::TEXT;

-- ---------------------------------------------------------------------
-- 4) CONFIRMAÇÃO FINAL — deve retornar 0 em todas (exceto conflitos manuais)
-- ---------------------------------------------------------------------
SELECT 'itens' AS tabela, count(*) AS com_ponto_restante
FROM itens WHERE codigo_completo::TEXT LIKE '%.%'
UNION ALL
SELECT 'movimentacoes', count(*)
FROM movimentacoes WHERE codigo_completo::TEXT LIKE '%.%'
UNION ALL
SELECT 'itens_doacao.codigo_item', count(*)
FROM itens_doacao WHERE codigo_item::TEXT LIKE '%.%';
