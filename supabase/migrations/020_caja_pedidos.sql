-- Migración 020: Módulo Caja y Pedidos

-- FK pedido_id en caja_movimientos (para vincular cobros de pedidos)
ALTER TABLE caja_movimientos
  ADD COLUMN IF NOT EXISTS pedido_id UUID REFERENCES pedidos(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_caja_pedido ON caja_movimientos(pedido_id);

-- Tabla de cierres diarios
CREATE TABLE IF NOT EXISTS cierres_dia (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fecha           DATE NOT NULL UNIQUE,
  saldo_apertura  NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_ingresos  NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_egresos   NUMERIC(14,2) NOT NULL DEFAULT 0,
  saldo_cierre    NUMERIC(14,2) NOT NULL DEFAULT 0,
  notas           TEXT,
  cerrado_at      TIMESTAMPTZ DEFAULT NOW(),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cierres_fecha ON cierres_dia(fecha);

-- RLS
ALTER TABLE cierres_dia ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'cierres_dia' AND policyname = 'auth_all') THEN
    CREATE POLICY "auth_all" ON cierres_dia FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
