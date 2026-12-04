-- Drop duplicated identity columns from Utilizador (single source of truth: auth.users)
DROP INDEX IF EXISTS "Utilizador_email_key";
ALTER TABLE "Utilizador"
  DROP COLUMN IF EXISTS "nome",
  DROP COLUMN IF EXISTS "email";

CREATE OR REPLACE VIEW "UtilizadorPerfil" AS
SELECT
  u.id_utilizador AS "idUtilizador",
  u.papel,
  u.ativo,
  u.data_registo AS "dataRegisto",
  COALESCE(a.email::text, '') AS email,
  COALESCE(
    NULLIF(
      trim(concat_ws(
        ' ',
        NULLIF(trim(a.raw_user_meta_data->>'first_name'), ''),
        NULLIF(trim(a.raw_user_meta_data->>'last_name'), '')
      )),
      ''
    ),
    NULLIF(split_part(COALESCE(a.email::text, ''), '@', 1), ''),
    'Utilizador'
  ) AS nome
FROM "Utilizador" u
LEFT JOIN auth.users a ON a.id = u.id_utilizador;
