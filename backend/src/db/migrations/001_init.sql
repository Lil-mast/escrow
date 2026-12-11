-- 001_init.sql
-- Initial schema for the Escrow API.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL,
  password_hash text NOT NULL,
  name          text NOT NULL,
  role_title    text NOT NULL DEFAULT 'Verified Escrow Member',
  account_id    text NOT NULL,
  avatar_url    text,
  trust_level   text NOT NULL DEFAULT 'Level 1 Verified Identity',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_email_not_blank CHECK (length(btrim(email)) > 0),
  CONSTRAINT users_name_not_blank CHECK (length(btrim(name)) > 0)
);

CREATE UNIQUE INDEX users_email_key ON users (lower(email));
CREATE UNIQUE INDEX users_account_id_key ON users (account_id);
CREATE TRIGGER users_set_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE sessions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash   text NOT NULL,
  user_agent   text,
  ip           inet,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL
);

CREATE UNIQUE INDEX sessions_token_hash_key ON sessions (token_hash);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);
CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);

CREATE TABLE escrows (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_code      text NOT NULL,
  title                 text NOT NULL,
  detail_title          text,
  buyer_id              uuid REFERENCES users (id) ON DELETE SET NULL,
  buyer_name            text NOT NULL,
  creator_id            uuid NOT NULL REFERENCES users (id),
  amount_cents          bigint NOT NULL,
  currency              text NOT NULL DEFAULT 'KES',
  fee_bps               integer NOT NULL DEFAULT 100,
  status                text NOT NULL DEFAULT 'locked',
  sub_status_label      text NOT NULL DEFAULT 'Funded',
  progress_percent      integer NOT NULL DEFAULT 0,
  milestones_count      integer NOT NULL DEFAULT 1,
  deposit_type          text NOT NULL DEFAULT 'Encrypted Ksh Escrow',
  inspection_window_days integer NOT NULL DEFAULT 14,
  settlement_rail       text NOT NULL DEFAULT 'Verified Banking Partner',
  delivery_label        text,
  hero_image_url        text,
  notes                 text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT escrows_amount_non_negative CHECK (amount_cents >= 0),
  CONSTRAINT escrows_fee_bps_range CHECK (fee_bps >= 0 AND fee_bps <= 10000),
  CONSTRAINT escrows_status_valid CHECK (status IN ('locked', 'completed', 'disputed')),
  CONSTRAINT escrows_progress_range CHECK (progress_percent >= 0 AND progress_percent <= 100),
  CONSTRAINT escrows_milestones_count_positive CHECK (milestones_count >= 0),
  CONSTRAINT escrows_inspection_window_valid CHECK (inspection_window_days IN (7, 14, 30))
);

CREATE UNIQUE INDEX escrows_transaction_code_key ON escrows (transaction_code);
CREATE INDEX escrows_creator_id_idx ON escrows (creator_id);
CREATE INDEX escrows_buyer_id_idx ON escrows (buyer_id);
CREATE INDEX escrows_status_created_at_idx ON escrows (status, created_at DESC);
CREATE TRIGGER escrows_set_updated_at
  BEFORE UPDATE ON escrows
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE escrow_members (
  escrow_id  uuid NOT NULL REFERENCES escrows (id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (escrow_id, user_id),
  CONSTRAINT escrow_members_role_valid CHECK (role IN ('buyer', 'creator'))
);

CREATE INDEX escrow_members_user_id_idx ON escrow_members (user_id);

CREATE TABLE milestones (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escrow_id    uuid NOT NULL REFERENCES escrows (id) ON DELETE CASCADE,
  position     integer NOT NULL,
  title        text NOT NULL,
  subtitle     text,
  amount_cents bigint NOT NULL,
  status       text NOT NULL DEFAULT 'pending',
  due_at       timestamptz,
  verified_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT milestones_position_positive CHECK (position >= 1),
  CONSTRAINT milestones_amount_non_negative CHECK (amount_cents >= 0),
  CONSTRAINT milestones_status_valid CHECK (status IN ('pending', 'submitted', 'verified', 'released'))
);

CREATE INDEX milestones_escrow_id_idx ON milestones (escrow_id);
CREATE UNIQUE INDEX milestones_escrow_position_key ON milestones (escrow_id, position);

CREATE TABLE escrow_events (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escrow_id     uuid NOT NULL REFERENCES escrows (id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
  type          text NOT NULL,
  actor_label   text NOT NULL,
  description   text NOT NULL,
  tone          text NOT NULL DEFAULT 'tertiary',
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT escrow_events_tone_valid CHECK (tone IN ('primary', 'success', 'warning', 'danger', 'tertiary'))
);

CREATE INDEX escrow_events_escrow_created_idx ON escrow_events (escrow_id, created_at DESC);

CREATE TABLE payout_methods (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type       text NOT NULL,
  label      text NOT NULL,
  details    text NOT NULL,
  status     text NOT NULL DEFAULT 'Active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payout_methods_type_valid CHECK (type IN ('bank', 'crypto', 'paypal', 'wise', 'other'))
);

CREATE INDEX payout_methods_user_id_idx ON payout_methods (user_id);
CREATE TRIGGER payout_methods_set_updated_at
  BEFORE UPDATE ON payout_methods
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE activity_log (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  escrow_id  uuid REFERENCES escrows (id) ON DELETE CASCADE,
  message    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX activity_log_user_created_idx ON activity_log (user_id, created_at DESC);
CREATE INDEX activity_log_escrow_idx ON activity_log (escrow_id);

CREATE TABLE alerts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title         text NOT NULL,
  description   text NOT NULL,
  target_screen text,
  escrow_id     uuid REFERENCES escrows (id) ON DELETE SET NULL,
  read_at       timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX alerts_user_unread_idx ON alerts (user_id, read_at);
CREATE INDEX alerts_created_at_idx ON alerts (created_at DESC);
