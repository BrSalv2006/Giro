-- Drop password_hash column since authentication is handled exclusively by Supabase Auth
ALTER TABLE "Utilizador" DROP COLUMN IF EXISTS "password_hash";
