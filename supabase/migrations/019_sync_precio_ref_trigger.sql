-- Trigger: mantiene precio_ref = costo automáticamente.
-- Así cualquier script que actualice costo no desincroniza los comprobantes.
CREATE OR REPLACE FUNCTION sync_precio_ref()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.costo IS DISTINCT FROM OLD.costo THEN
    NEW.precio_ref := NEW.costo;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_precio_ref ON materiales;
CREATE TRIGGER trg_sync_precio_ref
  BEFORE UPDATE ON materiales
  FOR EACH ROW EXECUTE FUNCTION sync_precio_ref();
