-- 002_neon_auth.sql
-- Move authentication to Managed Better Auth (Neon Auth).
--
-- Neon Auth owns users, password hashes, sessions, and verification tokens in
-- the neon_auth schema. The local users table keeps the escrow profile and
-- links to a Better Auth identity with auth_user_id.

ALTER TABLE users ADD COLUMN auth_user_id uuid;

CREATE UNIQUE INDEX users_auth_user_id_key ON users (auth_user_id);

DROP TABLE IF EXISTS sessions;

ALTER TABLE users DROP COLUMN IF EXISTS password_hash;
