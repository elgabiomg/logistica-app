-- Mantiene costo y precio_ref iguales sin importar cuál se edite.
-- 019 solo copiaba costo -> precio_ref; editar "Costo mayorista (c/IVA)" (precio_ref) en el
-- editor de productos dejaba costo (lista de compras de la jornada) con el valor viejo.
-- Si se cambian los dos a la vez (importación con ambas columnas), se respetan los dos valores.
CREATE OR REPLACE FUNCTION sync_precio_ref()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.costo IS DISTINCT FROM OLD.costo
     AND NEW.precio_ref IS NOT DISTINCT FROM OLD.precio_ref THEN
    NEW.precio_ref := NEW.costo;
  ELSIF NEW.precio_ref IS DISTINCT FROM OLD.precio_ref
     AND NEW.costo IS NOT DISTINCT FROM OLD.costo THEN
    NEW.costo := NEW.precio_ref;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
