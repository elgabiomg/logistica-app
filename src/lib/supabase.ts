import { createClient, SupabaseClient } from '@supabase/supabase-js'

// Lazy singleton — only created in the browser, never during SSR/build
let _client: SupabaseClient | null = null

function getClient(): SupabaseClient {
  if (_client) return _client
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('Supabase env vars not set')
  _client = createClient(url, key)
  return _client
}

export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return (getClient() as any)[prop]
  }
})

export type EstadoPedido = 'pendiente' | 'preparacion' | 'urgente' | 'entregado' | 'atrasado' | 'cancelado'

export interface Proveedor {
  id: string; nombre: string; telefono?: string; direccion?: string
  email?: string; notas?: string; activo: boolean; created_at: string
  descuento_contado?: number; descuento_transferencia?: number; descuento_tarjeta?: number
}
export interface Material {
  id: string; nombre: string; unidad: string; precio_ref?: number
  proveedor_id?: string; proveedores?: Proveedor; notas?: string; activo: boolean
  codigo?: string; rubro?: string; stock?: number; costo?: number; ext_id?: number; recargo?: number
  lista1_pct?: number; lista2_pct?: number; lista3_pct?: number
}
export interface PedidoItem {
  id: string; pedido_id: string; material_id: string; cantidad: number
  precio_unitario?: number; notas?: string
  materiales?: Material & { proveedores?: Proveedor }
}
export interface Pedido {
  id: string; codigo: string; cliente: string; direccion: string; zona: string
  estado: EstadoPedido; fecha_entrega: string; hora_entrega: string
  observaciones?: string; atrasado: boolean; created_at: string; updated_at: string
  pedido_items?: PedidoItem[]
}
export interface ItemListaCompras {
  material_id: string; material: string; unidad: string; precio_ref: number
  proveedor_id: string; proveedor: string; proveedor_tel: string; proveedor_dir: string
  cantidad_total: number; costo_estimado: number
}
export interface ItemHojaRuta {
  id: string; codigo: string; cliente: string; direccion: string; zona: string
  estado: EstadoPedido; fecha_entrega: string; hora_entrega: string
  observaciones?: string; atrasado: boolean
  items: Array<{ material: string; cantidad: number; unidad: string; proveedor: string }>
}

export const getPedidos = async () => {
  const { data, error } = await getClient()
    .from('pedidos')
    .select('*, pedido_items(*, materiales(*, proveedores(*)))')
    .order('fecha_entrega').order('hora_entrega')
  if (error) throw error
  return data as Pedido[]
}

export const createPedido = async (pedido: {
  cliente: string; direccion: string; zona: string
  fecha_entrega: string; hora_entrega: string; observaciones?: string
  items: Array<{ material_id: string; cantidad: number; precio_unitario?: number }>
}) => {
  const c = getClient()
  const { count } = await c.from('pedidos').select('*', { count: 'exact', head: true })
  const codigo = `PED-${String((count || 0) + 1).padStart(3, '0')}`
  // Campos vacíos → null (permite guardar pedidos incompletos / borradores)
  const { data: nuevo, error: e1 } = await c
    .from('pedidos').insert({
      cliente: pedido.cliente || 'Sin nombre',
      direccion: pedido.direccion || null,
      zona: pedido.zona || null,
      fecha_entrega: pedido.fecha_entrega || null,
      hora_entrega: pedido.hora_entrega || null,
      observaciones: pedido.observaciones || null,
      codigo
    })
    .select().single()
  if (e1) throw e1
  // Insertar solo los ítems válidos (puede no haber ninguno)
  if (pedido.items.length) {
    const { error: e2 } = await c.from('pedido_items')
      .insert(pedido.items.map((i) => ({ ...i, pedido_id: nuevo.id })))
    if (e2) throw e2
  }
  return nuevo
}

export const updateEstadoPedido = async (id: string, estado: EstadoPedido) => {
  const { data, error } = await getClient().from('pedidos')
    .update({ estado, atrasado: estado === 'atrasado' }).eq('id', id).select().single()
  if (error) throw error
  return data
}

export const deletePedido = async (id: string) => {
  const { error } = await getClient().from('pedidos').delete().eq('id', id)
  if (error) throw error
}

export const updatePedido = async (id: string, updates: {
  cliente?: string; direccion?: string|null; zona?: string|null
  fecha_entrega?: string|null; hora_entrega?: string|null
  observaciones?: string|null; estado?: EstadoPedido
}) => {
  const patch: any = { ...updates }
  // normalizar vacíos a null para columnas opcionales
  for (const k of ['direccion','zona','fecha_entrega','hora_entrega','observaciones'] as const) {
    if (k in patch && (patch[k] === '' || patch[k] === undefined)) patch[k] = null
  }
  if (patch.estado) patch.atrasado = patch.estado === 'atrasado'
  const { data, error } = await getClient().from('pedidos').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}

export const getMateriales = async () => {
  const PAGE = 1000
  let all: any[] = []
  let from = 0
  while (true) {
    const { data, error } = await getClient()
      .from('materiales').select('*, proveedores(*)').eq('activo', true).order('nombre').range(from, from + PAGE - 1)
    if (error) throw error
    if (!data || data.length === 0) break
    all = all.concat(data)
    if (data.length < PAGE) break
    from += PAGE
  }
  return all as (Material & { proveedores: Proveedor })[]
}

export const createMaterial = async (m: Partial<Material>) => {
  const { data, error } = await getClient().from('materiales').insert(m).select().single()
  if (error) throw error
  return data
}

export const updateMaterial = async (id: string, updates: Partial<Material>) => {
  const { data, error } = await getClient().from('materiales').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}

export const deleteMaterial = async (id: string) => {
  const { error } = await getClient().from('materiales').update({ activo: false }).eq('id', id)
  if (error) throw error
}

// Importación masiva (upsert) — para actualizar desde Excel/CSV
export const bulkUpsertClientes = async (rows: Partial<Cliente>[]) => {
  // sin ext_id: insert; con ext_id: upsert por ext_id
  const c = getClient()
  let ok = 0
  for (let i = 0; i < rows.length; i += 200) {
    const lote = rows.slice(i, i + 200)
    const { error } = await c.from('clientes').upsert(lote as any, { onConflict: 'ext_id', ignoreDuplicates: false })
    if (error) {
      // fallback: insertar sin upsert
      const { error: e2 } = await c.from('clientes').insert(lote as any)
      if (e2) throw e2
    }
    ok += lote.length
  }
  return ok
}

export const bulkUpsertMateriales = async (rows: Partial<Material>[]) => {
  const c = getClient()
  let ok = 0
  for (let i = 0; i < rows.length; i += 200) {
    const lote = rows.slice(i, i + 200)
    const { error } = await c.from('materiales').upsert(lote as any, { onConflict: 'nombre', ignoreDuplicates: false })
    if (error) throw error
    ok += lote.length
  }
  return ok
}

export const getProveedores = async () => {
  const { data, error } = await getClient()
    .from('proveedores').select('*, materiales(*)').eq('activo', true).order('nombre')
  if (error) throw error
  return data
}

export const createProveedor = async (p: Partial<Proveedor>) => {
  const { data, error } = await getClient().from('proveedores').insert(p).select().single()
  if (error) throw error
  return data
}

export const updateProveedor = async (id: string, updates: Partial<Proveedor>) => {
  const { data, error } = await getClient().from('proveedores').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}

export const deleteProveedor = async (id: string) => {
  const { error } = await getClient().from('proveedores').update({ activo: false }).eq('id', id)
  if (error) throw error
}

// ─── TIPOS: listas de precios ─────────────────────────────────────────────────
export interface ListaPreciosItem {
  id: string; lista_id: string; material_id?: string
  descripcion_original: string; precio: number; unidad?: string
  materiales?: Material
}
export interface ListaPrecios {
  id: string; proveedor_id: string; nombre: string; activa: boolean; created_at: string
  lista_precios_items?: ListaPreciosItem[]
}

export const getListaPrecios = async (proveedorId: string): Promise<ListaPrecios | null> => {
  const { data, error } = await getClient()
    .from('listas_precios')
    .select('*, lista_precios_items(*, materiales(*))')
    .eq('proveedor_id', proveedorId)
    .eq('activa', true)
    .order('created_at', { ascending: false })
    .limit(1)
  if (error) throw error
  return (data?.[0] as ListaPrecios) ?? null
}

// Normaliza una descripción para comparar productos entre cargas de forma robusta.
// Ignora mayúsculas, acentos, espacios, puntuación y el sufijo " (+IVA xx%)".
// Así "Cemento Loma Negra X 25kg" y "Cemento Loma Negra x 25 Kg" coinciden.
const RE_ACENTOS = /[̀-ͯ]/g
// Conserva "." y "/" para no confundir 1.5 con 15 ni 1/2 con 12.
export const normalizarDesc = (s: string): string =>
  s.toLowerCase()
    .normalize('NFD').replace(RE_ACENTOS, '')            // quitar acentos
    .replace(/\(\s*\+?\s*iva[^)]*\)/gi, '')              // quitar "(+IVA xx%)"
    .replace(/[º°ª]/g, '')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[^a-z0-9./]/g, '')                         // dejar letras, números, "." y "/"

export interface ResumenGuardado {
  preciosAplicados: number; itemsNuevos: number; sinEnlazar: number; errores: string[]
}

// Corre las operaciones de a N en paralelo y junta los errores (no los pierde en silencio).
const enLotes = async (tareas: Array<() => PromiseLike<{ error: any }>>, n = 20): Promise<string[]> => {
  const errores: string[] = []
  for (let i = 0; i < tareas.length; i += n) {
    const res = await Promise.all(tareas.slice(i, i + n).map(t => t()))
    res.forEach(r => { if (r.error) errores.push(r.error.message || String(r.error)) })
  }
  return errores
}

// Los precios de `items` ya deben venir finales (con IVA): es lo que se guarda en la base.
// Escribe `costo` y `precio_ref` juntos, porque lista de compras (costo) y comprobantes
// (precio_ref) leen campos distintos y no pueden quedar desfasados.
export const saveListaPrecios = async (
  proveedorId: string,
  nombre: string,
  items: Array<{ material_id?: string | null; descripcion_original: string; precio: number; unidad?: string }>,
  incluyeIva: boolean = true
): Promise<{ lista: ListaPrecios; resumen: ResumenGuardado }> => {
  const conIva = (p: number) => incluyeIva ? p : Math.round(p * 1.21 * 100) / 100
  items = items.map(i => ({ ...i, precio: conIva(i.precio) })).filter(i => i.precio > 0)
  const c = getClient()
  const errores: string[] = []
  const aplicar = new Map<string, number>()          // material_id → precio final (el último gana)
  let sinEnlazar = 0
  let itemsNuevos = 0

  const existente = await getListaPrecios(proveedorId)
  let lista: ListaPrecios
  let nuevos: typeof items = items

  if (existente) {
    // ── MODO ACTUALIZACIÓN: match por descripción normalizada, solo se actualizan precios ──
    lista = existente
    const porDesc = new Map((existente.lista_precios_items || []).map(it => [normalizarDesc(it.descripcion_original), it]))
    const tareas: Array<() => PromiseLike<{ error: any }>> = []
    nuevos = []
    for (const item of items) {
      const match = porDesc.get(normalizarDesc(item.descripcion_original))
      // El enlace elegido/aprobado en la vista previa manda; si no hay, se conserva el guardado.
      const materialFinal = item.material_id || match?.material_id || null
      if (materialFinal) aplicar.set(materialFinal, item.precio); else sinEnlazar++
      if (match) {
        tareas.push(() => c.from('lista_precios_items').update({
          precio: item.precio, descripcion_original: item.descripcion_original,
          material_id: materialFinal, unidad: item.unidad ?? match.unidad
        }).eq('id', match.id))
      } else {
        nuevos.push({ ...item, material_id: materialFinal })
      }
    }
    errores.push(...await enLotes(tareas))
    const { error } = await c.from('listas_precios').update({ nombre }).eq('id', existente.id)
    if (error) errores.push(error.message)
  } else {
    // ── PRIMERA CARGA ──
    const { data, error } = await c.from('listas_precios').insert({ proveedor_id: proveedorId, nombre }).select().single()
    if (error) throw error
    lista = data as ListaPrecios
    for (const item of items) {
      if (item.material_id) aplicar.set(item.material_id, item.precio); else sinEnlazar++
    }
  }

  for (let i = 0; i < nuevos.length; i += 200) {
    const lote = nuevos.slice(i, i + 200).map(n => ({
      material_id: n.material_id || null, descripcion_original: n.descripcion_original,
      precio: n.precio, unidad: n.unidad, lista_id: lista.id
    }))
    const { error } = await c.from('lista_precios_items').insert(lote)
    if (error) errores.push(error.message); else itemsNuevos += lote.length
  }

  errores.push(...await enLotes(Array.from(aplicar.entries()).map(([id, precio]) => () =>
    c.from('materiales').update({ precio_ref: precio, costo: precio }).eq('id', id))))

  return { lista, resumen: { preciosAplicados: aplicar.size, itemsNuevos, sinEnlazar, errores } }
}

export const getPreciosActivos = async (): Promise<Array<{
  material_id: string; precio: number; proveedor_id: string
}>> => {
  const { data, error } = await getClient()
    .from('lista_precios_items')
    .select('material_id, precio, listas_precios!inner(proveedor_id, activa)')
    .eq('listas_precios.activa', true)
    .not('material_id', 'is', null)
  if (error) return []
  return (data || []).map((d: any) => ({
    material_id: d.material_id,
    precio: d.precio,
    proveedor_id: d.listas_precios?.proveedor_id
  }))
}

export const getListaCompras = async () => {
  const { data, error } = await getClient().from('vista_lista_compras').select('*')
  if (error) throw error
  return data as ItemListaCompras[]
}

export const getHojasRuta = async (zona?: string) => {
  let q = getClient().from('vista_hoja_ruta').select('*')
  if (zona) q = q.eq('zona', zona)
  const { data, error } = await q
  if (error) throw error
  return data as ItemHojaRuta[]
}

export const getHistorialPedido = async (pedidoId: string) => {
  const { data, error } = await getClient().from('pedido_historial')
    .select('*').eq('pedido_id', pedidoId).order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export const marcarAtrasados = async () => {
  const { error } = await getClient().rpc('marcar_pedidos_atrasados')
  if (error) throw error
}

export const subscribeToEstados = (callback: (pedido: Pedido) => void) => {
  return getClient().channel('pedidos-realtime')
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pedidos' },
      (payload) => callback(payload.new as Pedido))
    .subscribe()
}

// ═══════════════════════════════════════════════════════════════════════════
//  ERP: empresa, clientes, vendedores, comprobantes, caja, cuenta corriente
// ═══════════════════════════════════════════════════════════════════════════

export interface EmpresaConfig {
  id: number; nombre?: string; direccion?: string; localidad?: string; provincia?: string; cp?: string
  cuit?: string; iibb?: string; condicion_iva?: string; inicio_actividad?: string
  telefono?: string; email?: string; logo_url?: string; logo_url_bw?: string; punto_venta?: number; pie_comprobante?: string
  recargo_general?: number; descuento_general?: number
  descuento_contado_nombre?: string; descuento_contado_pct?: number
  fin_debito_recargo_pct?: number
  fin_visa_3csi_desc_pct?: number; fin_visa_9_coef?: number; fin_visa_12_coef?: number
  fin_nx_8_coef?: number; fin_nx_10_coef?: number; fin_nx_12_coef?: number
  lista1_nombre?: string; lista1_pct?: number
  lista2_nombre?: string; lista2_pct?: number
  lista3_nombre?: string; lista3_pct?: number
  // Identidad de marca (migración 015)
  eslogan?: string; whatsapp?: string
  color_primario?: string; color_secundario?: string
  prefijo_remito?: string
}

// ─── JORNADAS DE REPARTO ──────────────────────────────────────────────────────
export type EstadoJornada = 'planificada' | 'activa' | 'cerrada'
export interface Jornada {
  id: string; fecha: string; estado: EstadoJornada; notas?: string
  created_at: string; updated_at: string
  jornada_comprobantes?: JornadaComprobante[]
}
export interface JornadaComprobante {
  id: string; jornada_id: string; comprobante_id: string; orden: number
  comprado: boolean; cargado: boolean
  entregado: boolean; fecha_entrega_real?: string | null
  gps_lat?: number | null; gps_lng?: number | null
  nombre_receptor?: string | null; dni_receptor?: string | null
  obs_entrega?: string | null; foto_remito_url?: string | null; firma_url?: string | null
  monto_cobrado?: number | null; medio_pago_cobro?: string | null
  comision_pct?: number | null; fecha_acreditacion?: string | null; cobro_caja_id?: string | null
  remito_numero?: number | null
  created_at: string
  comprobantes?: Comprobante
}

export const getJornadas = async (limit = 50): Promise<Jornada[]> => {
  const { data, error } = await getClient().from('jornadas').select('*')
    .order('fecha', { ascending: false }).limit(limit)
  if (error) throw error
  return (data || []) as Jornada[]
}

export const getJornada = async (id: string): Promise<Jornada> => {
  const { data, error } = await getClient().from('jornadas')
    .select('*, jornada_comprobantes(*, comprobantes(*, comprobante_items(*, materiales(*, proveedores(*))), clientes(*)))')
    .eq('id', id).single()
  if (error) throw error
  return data as Jornada
}

export const createJornada = async (fecha: string, notas?: string): Promise<Jornada> => {
  const { data, error } = await getClient().from('jornadas')
    .insert({ fecha, notas }).select().single()
  if (error) throw error
  return data as Jornada
}

export const updateJornada = async (id: string, updates: Partial<Pick<Jornada, 'estado' | 'notas'>>): Promise<Jornada> => {
  const { data, error } = await getClient().from('jornadas')
    .update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id).select().single()
  if (error) throw error
  return data as Jornada
}

export const agregarComprobantesAJornada = async (jornadaId: string, comprobanteIds: string[]): Promise<void> => {
  const c = getClient()
  const { data: existing } = await c.from('jornada_comprobantes')
    .select('comprobante_id').eq('jornada_id', jornadaId)
  const existingIds = new Set((existing || []).map((r: any) => r.comprobante_id))
  const nuevos = comprobanteIds.filter(id => !existingIds.has(id))
  if (!nuevos.length) return
  const { data: maxOrd } = await c.from('jornada_comprobantes')
    .select('orden').eq('jornada_id', jornadaId).order('orden', { ascending: false }).limit(1)
  const baseOrden = (maxOrd?.[0]?.orden ?? -1) + 1
  const { error } = await c.from('jornada_comprobantes')
    .insert(nuevos.map((id, i) => ({ jornada_id: jornadaId, comprobante_id: id, orden: baseOrden + i })))
  if (error) throw error
}

export const quitarComprobanteDeJornada = async (jornadaId: string, comprobanteId: string): Promise<void> => {
  const { error } = await getClient().from('jornada_comprobantes')
    .delete().eq('jornada_id', jornadaId).eq('comprobante_id', comprobanteId)
  if (error) throw error
}

export const reordenarJornada = async (jornadaId: string, ordenIds: string[]): Promise<void> => {
  const c = getClient()
  for (let i = 0; i < ordenIds.length; i++) {
    await c.from('jornada_comprobantes').update({ orden: i })
      .eq('jornada_id', jornadaId).eq('comprobante_id', ordenIds[i])
  }
}

export const updateJornadaComprobante = async (
  jornadaId: string, comprobanteId: string,
  updates: Partial<Omit<JornadaComprobante, 'id' | 'jornada_id' | 'comprobante_id' | 'created_at'>>
): Promise<void> => {
  const { error } = await getClient().from('jornada_comprobantes').update(updates)
    .eq('jornada_id', jornadaId).eq('comprobante_id', comprobanteId)
  if (error) throw error
}

export const registrarCobroJornada = async (
  jornadaId: string, comprobanteId: string,
  monto: number, medioPago: string, comprobanteNombre: string,
  comisionPct?: number, fechaAcreditacion?: string
): Promise<void> => {
  const c = getClient()
  const { data: jc } = await c.from('jornada_comprobantes').select('cobro_caja_id')
    .eq('jornada_id', jornadaId).eq('comprobante_id', comprobanteId).single()
  let cajaId = jc?.cobro_caja_id
  if (cajaId) {
    await c.from('caja_movimientos').update({ monto, medio_pago: medioPago }).eq('id', cajaId)
  } else {
    const { data: mov } = await c.from('caja_movimientos').insert({
      tipo: 'ingreso', concepto: `Cobro: ${comprobanteNombre}`,
      monto, medio_pago: medioPago, categoria: 'Ventas contado',
      comprobante_id: comprobanteId, fecha: new Date().toISOString().slice(0, 10)
    }).select().single()
    cajaId = mov?.id
  }
  await updateJornadaComprobante(jornadaId, comprobanteId, {
    monto_cobrado: monto, medio_pago_cobro: medioPago,
    comision_pct: comisionPct ?? null,
    fecha_acreditacion: fechaAcreditacion ?? null,
    cobro_caja_id: cajaId ?? null
  })
}

export const registrarEgresoCompra = async (
  concepto: string, monto: number, jornadaId: string
): Promise<void> => {
  const { error } = await getClient().from('caja_movimientos').insert({
    tipo: 'egreso', concepto, monto, medio_pago: 'efectivo',
    categoria: 'Compra de materiales',
    fecha: new Date().toISOString().slice(0, 10),
  })
  if (error) throw error
}

export const getEgresosJornada = async (fecha: string): Promise<number> => {
  const { data } = await getClient().from('caja_movimientos')
    .select('monto').eq('tipo', 'egreso')
    .eq('categoria', 'Compra de materiales').eq('fecha', fecha)
  return (data || []).reduce((s: number, r: any) => s + Number(r.monto || 0), 0)
}

export const generarRemitoNumero = async (jornadaId: string, comprobanteId: string): Promise<number> => {
  const c = getClient()
  // Buscar si ya tiene número (idempotente)
  const { data: existing } = await c.from('jornada_comprobantes')
    .select('id, remito_numero, comprobantes(*, comprobante_items(*, materiales(unidad, proveedores(nombre))), clientes(*)), jornadas(fecha)')
    .eq('jornada_id', jornadaId).eq('comprobante_id', comprobanteId).single()
  if (existing?.remito_numero) return existing.remito_numero

  // Siguiente número correlativo
  const { data: maxRow } = await c.from('jornada_comprobantes')
    .select('remito_numero').not('remito_numero', 'is', null)
    .order('remito_numero', { ascending: false }).limit(1)
  const siguiente = ((maxRow?.[0]?.remito_numero) || 0) + 1
  await c.from('jornada_comprobantes').update({ remito_numero: siguiente })
    .eq('jornada_id', jornadaId).eq('comprobante_id', comprobanteId)

  // Crear snapshot: leer datos de empresa + jornada_comprobante completo
  try {
    const [emp, jcData] = await Promise.all([
      getEmpresa(),
      c.from('jornada_comprobantes')
        .select('*, comprobantes(*, comprobante_items(*, materiales(unidad)), clientes(*))')
        .eq('id', existing!.id).single()
    ])
    const jc = jcData.data as any
    const comp = jc?.comprobantes
    const cliente = comp?.clientes || {}
    const items = (comp?.comprobante_items || []).map((it: any) => ({
      detalle: it.detalle, cantidad: Number(it.cantidad),
      unidad: it.materiales?.unidad || '', precio_unitario: Number(it.precio_unitario),
      importe: Number(it.importe),
    }))
    await c.from('remito_snapshots').upsert({
      jornada_comprobante_id: existing!.id,
      remito_numero: siguiente,
      empresa_nombre: emp.nombre, empresa_cuit: emp.cuit,
      empresa_direccion: emp.direccion, empresa_localidad: emp.localidad,
      empresa_telefono: emp.telefono, empresa_logo_url: emp.logo_url, empresa_logo_url_bw: emp.logo_url_bw || null,
      empresa_condicion_iva: emp.condicion_iva, prefijo_remito: emp.prefijo_remito || '0001',
      cliente_nombre: comp?.cliente_nombre, cliente_cuit: cliente.cuit,
      cliente_direccion: cliente.direccion, cliente_localidad: cliente.localidad,
      cliente_telefono: cliente.telefono,
      condicion_pago: comp?.condicion_pago, comp_tipo: comp?.tipo, comp_numero: comp?.numero,
      items,
      subtotal: Number(comp?.subtotal || 0), descuento: Number(comp?.descuento || 0),
      recargo: Number(comp?.recargo || 0), total: Number(comp?.total || 0),
      monto_cobrado: jc.monto_cobrado, medio_pago_cobro: jc.medio_pago_cobro,
      nombre_receptor: jc.nombre_receptor, dni_receptor: jc.dni_receptor,
      obs_entrega: jc.obs_entrega, firma_url: jc.firma_url,
      foto_remito_url: jc.foto_remito_url,
      gps_lat: jc.gps_lat, gps_lng: jc.gps_lng,
      fecha_entrega: jc.fecha_entrega_real,
    }, { onConflict: 'jornada_comprobante_id' })
  } catch { /* snapshot falla silenciosamente; el remito_numero ya fue guardado */ }

  return siguiente
}

export const convertirPresupuestoAFacturaX = async (comprobanteId: string): Promise<Comprobante> => {
  const c = getClient()
  const numero = await proximoNumero('factura_x')
  const { data, error } = await c.from('comprobantes')
    .update({ tipo: 'factura_x', numero }).eq('id', comprobanteId).select().single()
  if (error) throw error
  return data as Comprobante
}

export const getJornadaDeComprobante = async (comprobanteId: string): Promise<{ jornada_id: string; estado: EstadoJornada } | null> => {
  const { data } = await getClient().from('jornada_comprobantes')
    .select('jornada_id, jornadas!inner(estado)')
    .eq('comprobante_id', comprobanteId).limit(1)
  if (!data?.length) return null
  return { jornada_id: data[0].jornada_id, estado: (data[0] as any).jornadas?.estado }
}
export interface Cliente {
  id: string; nombre: string; direccion?: string; localidad?: string; provincia?: string; cp?: string
  cuit?: string; dni?: string; condicion_iva?: string; telefono?: string; email?: string; notas?: string
  activo: boolean; created_at: string
}
export interface Vendedor { id: string; nombre: string; activo: boolean }
export type TipoComprobante = 'presupuesto' | 'remito' | 'recibo' | 'factura_x' | 'nota_credito'
export interface ComprobanteItem {
  id?: string; comprobante_id?: string; material_id?: string | null
  codigo?: string; detalle: string; cantidad: number; precio_unitario: number; importe: number
  cantidad_entregada?: number
}
export interface Comprobante {
  id: string; tipo: TipoComprobante; punto_venta: number; numero: number
  cliente_id?: string | null; cliente_nombre?: string; vendedor?: string
  fecha: string; condicion_pago: string
  subtotal: number; recargo: number; descuento: number; percepciones: number; total: number
  observaciones?: string; estado: string; pedido_id?: string | null; created_at: string
  creado_por?: string; descuento_pct?: number
  comprobante_padre_id?: string | null; entrega_estado?: string | null; destino_pendiente?: string | null
  clientes?: Cliente; comprobante_items?: ComprobanteItem[]
}

// ── Empresa ──
export const getEmpresa = async (): Promise<EmpresaConfig> => {
  const { data, error } = await getClient().from('empresa_config').select('*').eq('id', 1).single()
  if (error) throw error
  return data as EmpresaConfig
}
export const updateEmpresa = async (updates: Partial<EmpresaConfig>) => {
  const { data, error } = await getClient().from('empresa_config').update(updates).eq('id', 1).select().single()
  if (error) throw error
  return data
}

// ── Vendedores / Operadores ──
export const getVendedores = async (): Promise<Vendedor[]> => {
  const { data, error } = await getClient().from('vendedores').select('*').eq('activo', true).order('nombre')
  if (error) throw error
  return (data || []) as Vendedor[]
}
export const crearVendedor = async (nombre: string) => {
  const { data, error } = await getClient().from('vendedores').insert({ nombre }).select().single()
  if (error) throw error
  return data as Vendedor
}
export const eliminarVendedor = async (id: string) => {
  const { error } = await getClient().from('vendedores').update({ activo: false }).eq('id', id)
  if (error) throw error
}

// ── Registro de actividad (auditoría: quién hizo qué) ──
export interface Actividad {
  id: string; created_at: string; operador?: string; accion?: string; entidad?: string; entidad_id?: string; detalle?: string
}
export const registrarActividad = async (operador: string, accion: string, entidad: string, detalle: string, entidad_id?: string) => {
  try { await getClient().from('actividad').insert({ operador, accion, entidad, detalle, entidad_id: entidad_id || null }) } catch {/* no bloquear la operación principal */}
}
export const getActividad = async (limit = 300): Promise<Actividad[]> => {
  const { data, error } = await getClient().from('actividad').select('*').order('created_at', { ascending: false }).limit(limit)
  if (error) throw error
  return (data || []) as Actividad[]
}

// ── Clientes ──
export const getClientes = async (): Promise<Cliente[]> => {
  const { data, error } = await getClient().from('clientes').select('*').eq('activo', true).order('nombre')
  if (error) throw error
  return (data || []) as Cliente[]
}
export const createCliente = async (c: Partial<Cliente>) => {
  const { data, error } = await getClient().from('clientes').insert(c).select().single()
  if (error) throw error
  return data as Cliente
}
export const updateCliente = async (id: string, updates: Partial<Cliente>) => {
  const { data, error } = await getClient().from('clientes').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id).select().single()
  if (error) throw error
  return data as Cliente
}
export const deleteCliente = async (id: string) => {
  const { error } = await getClient().from('clientes').update({ activo: false }).eq('id', id)
  if (error) throw error
}
export const registrarCCMov = async (clienteId: string, tipo: 'debe' | 'haber', monto: number, concepto: string, comprobanteId?: string) => {
  const { error } = await getClient().from('cc_movimientos').insert({ cliente_id: clienteId, tipo, monto, concepto, comprobante_id: comprobanteId || null })
  if (error) throw error
}
export interface CCMov { id: string; cliente_id?: string; tipo: 'debe'|'haber'; monto: number; concepto?: string; comprobante_id?: string|null; fecha: string; created_at: string }
export const getCCMovimientos = async (clienteId: string): Promise<CCMov[]> => {
  const { data, error } = await getClient().from('cc_movimientos').select('*').eq('cliente_id', clienteId)
    .order('fecha', { ascending: false }).order('created_at', { ascending: false })
  if (error) throw error
  return (data || []) as CCMov[]
}
export const getComprobantesCliente = async (clienteId: string): Promise<Comprobante[]> => {
  const { data, error } = await getClient().from('comprobantes').select('*').eq('cliente_id', clienteId)
    .order('fecha', { ascending: false }).limit(200)
  if (error) throw error
  return (data || []) as Comprobante[]
}
// Saldos de cuenta corriente por cliente (debe - haber)
export const getSaldosCC = async (): Promise<Record<string, number>> => {
  const { data, error } = await getClient().from('cc_movimientos').select('cliente_id,tipo,monto')
  if (error) return {}
  const map: Record<string, number> = {}
  for (const m of (data || []) as any[]) {
    if (!m.cliente_id) continue
    map[m.cliente_id] = (map[m.cliente_id] || 0) + (m.tipo === 'debe' ? Number(m.monto) : -Number(m.monto))
  }
  return map
}
export const getSaldoCliente = async (clienteId: string): Promise<number> => {
  const { data, error } = await getClient().from('cc_movimientos').select('tipo, monto').eq('cliente_id', clienteId)
  if (error) return 0
  return (data || []).reduce((s: number, m: any) => s + (m.tipo === 'debe' ? Number(m.monto) : -Number(m.monto)), 0)
}

// ── Comprobantes ──
export const getComprobantes = async (tipo?: TipoComprobante, limit = 300): Promise<Comprobante[]> => {
  // Listado liviano: sin traer las líneas (se cargan al abrir el detalle)
  let q = getClient().from('comprobantes').select('*, clientes(nombre,cuit)')
    .order('fecha', { ascending: false }).order('numero', { ascending: false }).limit(limit)
  if (tipo) q = q.eq('tipo', tipo)
  const { data, error } = await q
  if (error) throw error
  return (data || []) as Comprobante[]
}
// Búsqueda de comprobantes por número, fecha (YYYY-MM-DD o DD/MM/YYYY) o nombre de cliente
export const buscarComprobantes = async (q: string): Promise<Comprobante[]> => {
  const c = getClient(); const term = q.trim()
  if (!term) return []
  const sel = '*, clientes(nombre,cuit)'
  let iso: string | null = null
  if (/^\d{4}-\d{2}-\d{2}$/.test(term)) iso = term
  else { const m = term.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) iso = `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}` }
  if (iso) {
    const { data } = await c.from('comprobantes').select(sel).eq('fecha', iso).order('numero', { ascending: false }).limit(200)
    return (data || []) as Comprobante[]
  }
  if (/^\d+$/.test(term)) {
    const { data } = await c.from('comprobantes').select(sel).eq('numero', parseInt(term)).order('fecha', { ascending: false }).limit(200)
    return (data || []) as Comprobante[]
  }
  const res: Record<string, Comprobante> = {}
  const { data: byName } = await c.from('comprobantes').select(sel).ilike('cliente_nombre', `%${term}%`).order('fecha', { ascending: false }).limit(100)
  ;(byName || []).forEach((x: any) => res[x.id] = x)
  const { data: cliMatch } = await c.from('clientes').select('id').ilike('nombre', `%${term}%`).limit(60)
  const ids = (cliMatch || []).map((x: any) => x.id)
  if (ids.length) {
    const { data: byCli } = await c.from('comprobantes').select(sel).in('cliente_id', ids).order('fecha', { ascending: false }).limit(100)
    ;(byCli || []).forEach((x: any) => res[x.id] = x)
  }
  return Object.values(res).sort((a: any, b: any) => (b.fecha || '').localeCompare(a.fecha || '')).slice(0, 200)
}
export const getComprobante = async (id: string): Promise<Comprobante> => {
  const { data, error } = await getClient().from('comprobantes')
    .select('*, clientes(*), comprobante_items(*)').eq('id', id).single()
  if (error) throw error
  return data as Comprobante
}
export const proximoNumero = async (tipo: TipoComprobante): Promise<number> => {
  const { data } = await getClient().from('comprobantes').select('numero').eq('tipo', tipo)
    .order('numero', { ascending: false }).limit(1)
  return ((data?.[0]?.numero) || 0) + 1
}
export const createComprobante = async (
  comp: Omit<Comprobante, 'id' | 'created_at' | 'numero' | 'clientes' | 'comprobante_items'> & { numero?: number },
  items: ComprobanteItem[]
): Promise<Comprobante> => {
  const c = getClient()
  const numero = comp.numero ?? await proximoNumero(comp.tipo)
  const { data: cab, error: e1 } = await c.from('comprobantes')
    .insert({ ...comp, numero }).select().single()
  if (e1) throw e1
  if (items.length) {
    const { error: e2 } = await c.from('comprobante_items')
      .insert(items.map(i => ({ ...i, comprobante_id: cab.id })))
    if (e2) throw e2
  }
  return cab as Comprobante
}
export const deleteComprobante = async (id: string) => {
  const { error } = await getClient().from('comprobantes').delete().eq('id', id)
  if (error) throw error
}

// ── Remitos derivados de una factura (entregas parciales + acopio) ──
export interface RemitoLinea {
  item_id?: string; material_id?: string | null; codigo?: string; detalle: string; precio_unitario: number; cantidad: number
}
// Remitos asociados a una factura
export const getRemitosDeFactura = async (facturaId: string): Promise<Comprobante[]> => {
  const { data } = await getClient().from('comprobantes')
    .select('*, comprobante_items(*)').eq('comprobante_padre_id', facturaId).order('created_at', { ascending: true })
  return (data || []) as Comprobante[]
}
// Emite un remito con la totalidad o parte de los artículos de una factura.
// Descuenta del stock (si hay), actualiza lo entregado en la factura y marca el destino del resto.
export const emitirRemito = async (
  factura: Comprobante,
  lineas: RemitoLinea[],
  destino: 'acopio' | 'pendiente_entrega',
  operador?: string
): Promise<Comprobante> => {
  const c = getClient()
  const entregar = lineas.filter(l => l.cantidad > 0)
  if (!entregar.length) throw new Error('No hay artículos para entregar')
  const items: ComprobanteItem[] = entregar.map(l => ({
    material_id: l.material_id || null, codigo: l.codigo, detalle: l.detalle,
    cantidad: l.cantidad, precio_unitario: l.precio_unitario, importe: Math.round(l.cantidad * l.precio_unitario * 100) / 100
  }))
  const subtotal = Math.round(items.reduce((s, i) => s + i.importe, 0) * 100) / 100
  const remito = await createComprobante({
    tipo: 'remito', punto_venta: factura.punto_venta,
    cliente_id: factura.cliente_id || null, cliente_nombre: factura.cliente_nombre,
    vendedor: operador || factura.vendedor, fecha: new Date().toISOString().slice(0, 10),
    condicion_pago: factura.condicion_pago, subtotal, recargo: 0, descuento: 0, percepciones: 0, total: subtotal,
    observaciones: `Remito de Factura X N° ${String(factura.numero).padStart(8, '0')}`,
    estado: 'emitido', pedido_id: null, creado_por: operador, comprobante_padre_id: factura.id
  } as any, items)
  // Actualizar lo entregado en la factura y descontar stock
  for (const l of entregar) {
    if (l.item_id) {
      const { data: it } = await c.from('comprobante_items').select('cantidad_entregada').eq('id', l.item_id).single()
      const nueva = Number(it?.cantidad_entregada || 0) + l.cantidad
      await c.from('comprobante_items').update({ cantidad_entregada: nueva }).eq('id', l.item_id)
    }
    if (l.material_id) {
      const { data: m } = await c.from('materiales').select('stock').eq('id', l.material_id).single()
      if (m && m.stock != null) await c.from('materiales').update({ stock: Number(m.stock) - l.cantidad }).eq('id', l.material_id)
    }
  }
  // Recalcular estado de entrega de la factura
  const { data: itemsFac } = await c.from('comprobante_items').select('cantidad,cantidad_entregada').eq('comprobante_id', factura.id)
  const completo = (itemsFac || []).every((i: any) => Number(i.cantidad_entregada || 0) >= Number(i.cantidad))
  await c.from('comprobantes').update({ entrega_estado: completo ? 'completo' : 'parcial', destino_pendiente: completo ? null : destino }).eq('id', factura.id)
  return remito
}

// ── Resumen para el Panel General ──
export const getResumenGestion = async () => {
  const c = getClient()
  const hoy = new Date()
  const desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1).toISOString().slice(0, 10)
  try {
    const [compCount, ventasRes, cajaRes] = await Promise.all([
      c.from('comprobantes').select('*', { count: 'exact', head: true }),
      c.from('comprobantes').select('total,fecha').gte('fecha', desde),
      c.from('caja_movimientos').select('tipo,monto'),
    ])
    const vent = ventasRes.data || []
    const ventasMes = vent.reduce((s: number, r: any) => s + Number(r.total || 0), 0)
    const caja = (cajaRes.data || []).reduce((s: number, r: any) => s + (r.tipo === 'ingreso' ? 1 : -1) * Number(r.monto || 0), 0)
    return { comprobantesTotal: compCount.count || 0, ventasMes, cantMes: vent.length, cajaSaldo: caja }
  } catch {
    return { comprobantesTotal: 0, ventasMes: 0, cantMes: 0, cajaSaldo: 0 }
  }
}

// ── Caja / Flujo de caja ──
export interface CajaMov {
  id: string; tipo: 'ingreso' | 'egreso'; concepto: string; monto: number; medio_pago: string
  categoria?: string | null; creado_por?: string
  cliente_id?: string | null; comprobante_id?: string | null; fecha: string; created_at: string
}
// Categorías por defecto (unificado del software de flujo de caja)
export const CATEGORIAS_INGRESO = ['Ventas contado', 'Ventas a crédito', 'Cobros pendientes', 'Otros ingresos']
export const CATEGORIAS_EGRESO = ['Compra de materiales', 'Sueldos', 'Servicios y alquileres', 'Flete y logística', 'Gastos varios']

export const getCaja = async (desde?: string): Promise<CajaMov[]> => {
  let q = getClient().from('caja_movimientos').select('*').order('fecha', { ascending: false }).order('created_at', { ascending: false })
  if (desde) q = q.gte('fecha', desde)
  const { data, error } = await q
  if (error) throw error
  return (data || []) as CajaMov[]
}
export const createCajaMov = async (m: Partial<CajaMov>) => {
  const { data, error } = await getClient().from('caja_movimientos').insert(m).select().single()
  if (error) throw error
  return data
}
export const updateCajaMov = async (id: string, updates: Partial<CajaMov>) => {
  const { data, error } = await getClient().from('caja_movimientos').update(updates).eq('id', id).select().single()
  if (error) throw error
  return data
}
export const deleteCajaMov = async (id: string) => {
  const { error } = await getClient().from('caja_movimientos').delete().eq('id', id)
  if (error) throw error
}

// ── Cierres del día ──
export interface CierreDia {
  id: string; fecha: string
  saldo_apertura: number; total_ingresos: number; total_egresos: number; saldo_cierre: number
  notas?: string; cerrado_at: string; created_at: string
}

export const getCierreDia = async (fecha: string): Promise<CierreDia | null> => {
  const { data, error } = await getClient().from('cierres_dia').select('*').eq('fecha', fecha).maybeSingle()
  if (error) throw error
  return data as CierreDia | null
}

export const createCierreDia = async (cierre: Omit<CierreDia, 'id' | 'created_at' | 'cerrado_at'>) => {
  const { data, error } = await getClient()
    .from('cierres_dia').upsert(cierre, { onConflict: 'fecha' }).select().single()
  if (error) throw error
  return data as CierreDia
}

export const getUltimoCierre = async (): Promise<CierreDia | null> => {
  const { data, error } = await getClient()
    .from('cierres_dia').select('*').order('fecha', { ascending: false }).limit(1).maybeSingle()
  if (error) throw error
  return data as CierreDia | null
}

// ── Resumen del día para módulo Caja ──
export const getResumenHoy = async () => {
  const c = getClient()
  const hoy = new Date().toISOString().slice(0, 10)
  const [cajaHoyRes, pendientesRes, ultimoCierreRes] = await Promise.all([
    c.from('caja_movimientos').select('tipo,monto,concepto,categoria,medio_pago,created_at,id').eq('fecha', hoy).order('created_at', { ascending: false }),
    c.from('pedidos').select('id,cliente,total_estimado:pedido_items(precio_unitario,cantidad)').in('estado', ['pendiente', 'preparacion', 'urgente']),
    c.from('cierres_dia').select('saldo_cierre,fecha').order('fecha', { ascending: false }).limit(1).maybeSingle(),
  ])
  const movHoy = (cajaHoyRes.data || []) as CajaMov[]
  const ingresos = movHoy.filter(m => m.tipo === 'ingreso').reduce((s, m) => s + Number(m.monto), 0)
  const egresos = movHoy.filter(m => m.tipo === 'egreso').reduce((s, m) => s + Number(m.monto), 0)
  const saldoApertura = Number((ultimoCierreRes.data as any)?.saldo_cierre ?? 0)
  return {
    movHoy,
    ingresos,
    egresos,
    saldoApertura,
    saldoActual: saldoApertura + ingresos - egresos,
    pedidosPendientes: (pendientesRes.data || []).length,
    ultimoCierreFecha: (ultimoCierreRes.data as any)?.fecha ?? null,
  }
}

// ── Pedidos pendientes de cobro ──
export interface PedidoPorCobrar {
  id: string; codigo: string; cliente: string; direccion?: string
  estado: EstadoPedido; fecha_entrega?: string
  total_estimado: number; saldo_cliente: number
}

export const getPedidosPorCobrar = async (): Promise<PedidoPorCobrar[]> => {
  const c = getClient()
  const { data, error } = await c
    .from('pedidos')
    .select('id, codigo, cliente, direccion, estado, fecha_entrega, pedido_items(cantidad, precio_unitario)')
    .in('estado', ['pendiente', 'preparacion', 'urgente', 'entregado'])
    .order('fecha_entrega', { ascending: true })
  if (error) throw error
  return ((data || []) as any[]).map(p => ({
    id: p.id, codigo: p.codigo, cliente: p.cliente,
    direccion: p.direccion, estado: p.estado, fecha_entrega: p.fecha_entrega,
    total_estimado: (p.pedido_items || []).reduce(
      (s: number, i: any) => s + Number(i.cantidad || 0) * Number(i.precio_unitario || 0), 0
    ),
    saldo_cliente: 0,
  }))
}

// ── Pedido simplificado desde módulo Caja ──
export const createPedidoCaja = async (p: {
  cliente: string; telefono?: string; direccion?: string
  fecha_entrega?: string; observaciones?: string
  items: Array<{ material_id: string; cantidad: number; precio_unitario?: number }>
}) => {
  const c = getClient()
  const { count } = await c.from('pedidos').select('*', { count: 'exact', head: true })
  const codigo = `PED-${String((count || 0) + 1).padStart(3, '0')}`
  const { data: nuevo, error: e1 } = await c.from('pedidos').insert({
    codigo, cliente: p.cliente || 'Sin nombre',
    direccion: p.direccion || null, zona: 'Sin zona',
    fecha_entrega: p.fecha_entrega || null, hora_entrega: null,
    observaciones: p.observaciones || null,
  }).select().single()
  if (e1) throw e1
  if (p.items.length > 0) {
    const { error: e2 } = await c.from('pedido_items').insert(
      p.items.map(i => ({ pedido_id: nuevo.id, material_id: i.material_id, cantidad: i.cantidad, precio_unitario: i.precio_unitario }))
    )
    if (e2) throw e2
  }
  return nuevo
}

// ── Historial de movimientos paginado ──
export const getHistorialCaja = async (opts: { desde?: string; hasta?: string; tipo?: string; limit?: number; offset?: number }) => {
  let q = getClient().from('caja_movimientos').select('*', { count: 'exact' })
    .order('fecha', { ascending: false }).order('created_at', { ascending: false })
  if (opts.desde) q = q.gte('fecha', opts.desde)
  if (opts.hasta) q = q.lte('fecha', opts.hasta)
  if (opts.tipo && opts.tipo !== 'todos') q = q.eq('tipo', opts.tipo)
  q = q.range(opts.offset ?? 0, (opts.offset ?? 0) + (opts.limit ?? 30) - 1)
  const { data, error, count } = await q
  if (error) throw error
  return { data: (data || []) as CajaMov[], total: count ?? 0 }
}

// ── Resumen mensual para pantalla Resumen ──
export const getResumenMes = async (año: number, mes: number) => {
  const desde = `${año}-${String(mes).padStart(2, '0')}-01`
  const hasta = new Date(año, mes, 0).toISOString().slice(0, 10)
  const { data, error } = await getClient()
    .from('caja_movimientos').select('tipo, monto, categoria, fecha, medio_pago')
    .gte('fecha', desde).lte('fecha', hasta)
  if (error) throw error
  const movs = (data || []) as any[]
  const ingresos = movs.filter(m => m.tipo === 'ingreso').reduce((s, m) => s + Number(m.monto), 0)
  const egresos = movs.filter(m => m.tipo === 'egreso').reduce((s, m) => s + Number(m.monto), 0)
  const porCategoria = movs.reduce((acc: Record<string, number>, m) => {
    const k = m.categoria || 'Sin categoría'
    acc[k] = (acc[k] || 0) + Number(m.monto)
    return acc
  }, {})
  const porDia: Record<string, { ingresos: number; egresos: number }> = {}
  movs.forEach(m => {
    if (!porDia[m.fecha]) porDia[m.fecha] = { ingresos: 0, egresos: 0 }
    porDia[m.fecha][m.tipo === 'ingreso' ? 'ingresos' : 'egresos'] += Number(m.monto)
  })
  return { ingresos, egresos, balance: ingresos - egresos, porCategoria, porDia, total: movs.length }
}
