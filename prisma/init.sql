DO $$ BEGIN
  CREATE TYPE order_status AS ENUM (
    'PENDING_PICKUP','PICKED_UP','WASHING','DRYING_IRONING','OUT_FOR_DELIVERY','DELIVERED','CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('UNPAID', 'STK_SENT', 'PAID');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DROP TABLE IF EXISTS tenants CASCADE;

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  order_code VARCHAR(16) UNIQUE NOT NULL,
  customer_name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  hostel_or_building VARCHAR(120) NOT NULL,
  room_number VARCHAR(40) NOT NULL,
  pickup_window VARCHAR(80) NOT NULL,
  estimated_kg NUMERIC(6,2) DEFAULT 0,
  ironing_pieces INT DEFAULT 0,
  actual_kg NUMERIC(6,2),
  items_json JSONB DEFAULT '{}'::jsonb,
  coats_jackets INT DEFAULT 0,
  suits INT DEFAULT 0,
  duvets INT DEFAULT 0,
  blankets INT DEFAULT 0,
  bedsheets INT DEFAULT 0,
  bed_covers INT DEFAULT 0,
  white_shoes INT DEFAULT 0,
  coloured_shoes INT DEFAULT 0,
  carpet_sqft NUMERIC(8,2) DEFAULT 0,
  delivery_fee INT DEFAULT 0,
  estimated_total INT NOT NULL,
  final_total INT NOT NULL,
  status order_status DEFAULT 'PENDING_PICKUP',
  payment_status payment_status DEFAULT 'UNPAID',
  mpesa_checkout_id VARCHAR(80) UNIQUE,
  mpesa_receipt VARCHAR(40),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE orders DROP COLUMN IF EXISTS tenant_id;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS ironing_pieces INT DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS items_json JSONB DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  title VARCHAR(140) NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'Supplies & Detergents',
  amount INT NOT NULL CHECK (amount >= 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
