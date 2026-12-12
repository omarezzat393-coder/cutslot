-- CutSlot database schema. Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('CUSTOMER', 'STAFF', 'ADMIN'))
);

CREATE TABLE IF NOT EXISTS services (
  id               SERIAL PRIMARY KEY,
  name             TEXT NOT NULL UNIQUE,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  base_price       NUMERIC(10, 2) NOT NULL CHECK (base_price >= 0),
  active           BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS availability_slots (
  id                SERIAL PRIMARY KEY,
  service_id        INTEGER NOT NULL REFERENCES services (id),
  starts_at         TIMESTAMPTZ NOT NULL,
  assigned_staff_id INTEGER NOT NULL REFERENCES users (id),
  -- A barber cannot be in two places at once.
  UNIQUE (assigned_staff_id, starts_at)
);

CREATE TABLE IF NOT EXISTS bookings (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id),
  service_id INTEGER NOT NULL REFERENCES services (id),
  slot_id    INTEGER NOT NULL REFERENCES availability_slots (id),
  starts_at  TIMESTAMPTZ NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
  price      NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE availability_slots ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;

-- BR1: a slot can have at most one ACTIVE booking.
-- The index is partial so that a cancelled booking releases its slot for someone else.
CREATE UNIQUE INDEX IF NOT EXISTS one_active_booking_per_slot
  ON bookings (slot_id)
  WHERE status IN ('PENDING', 'CONFIRMED');

CREATE INDEX IF NOT EXISTS slots_by_service_and_time ON availability_slots (service_id, starts_at);
CREATE INDEX IF NOT EXISTS bookings_by_user ON bookings (user_id);

-- Transactional notification outbox. Each recipient acknowledges the same unique event ID.
CREATE TABLE IF NOT EXISTS notification_deliveries (
  event_id UUID NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(event_id,user_id)
);
CREATE INDEX IF NOT EXISTS notification_due ON notification_deliveries(next_attempt_at);
