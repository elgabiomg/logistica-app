'use client'
export const dynamic = 'force-dynamic'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { getMateriales, createPedidoCaja, type Material } from '@/lib/supabase'

const C = {
  bg: '#0F1117', surface: '#1A1D27', surfaceAlt: '#21263A', border: '#2A2F45',
  accent: '#F5A623', accentDim: '#3D2D0A',
  green: '#27AE60', greenDim: '#0A2615',
  red: '#E74C3C', redDim: '#2D0B09',
  text: '#E8ECF4', textMuted: '#7B8299', textDim: '#4A5068',
}

const fmt = (n: number) => '$ ' + Math.round(n).toLocaleString('es-AR')

interface ItemPedido { material: Material; cantidad: number; precio: number }

function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}>
      <div style={{ width: 24, height: 24, border: `3px solid ${C.border}`, borderTopColor: C.accent, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

export default function NuevoPedido() {
  const router = useRouter()
  const [materiales, setMateriales] = useState<Material[]>([])
  const [loadingMats, setLoadingMats] = useState(true)
  const [cliente, setCliente] = useState('')
  const [telefono, setTelefono] = useState('')
  const [direccion, setDireccion] = useState('')
  const [fechaEntrega, setFechaEntrega] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [items, setItems] = useState<ItemPedido[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const busRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    getMateriales().then(m => {
      setMateriales(m.filter(x => x.activo))
    }).finally(() => setLoadingMats(false))
  }, [])

  const resultados = busqueda.length > 1
    ? materiales.filter(m => m.nombre.toLowerCase().includes(busqueda.toLowerCase())).slice(0, 8)
    : []

  const agregarItem = (m: Material) => {
    setBusqueda('')
    const ya = items.find(i => i.material.id === m.id)
    if (ya) {
      setItems(items.map(i => i.material.id === m.id ? { ...i, cantidad: i.cantidad + 1 } : i))
    } else {
      setItems([...items, { material: m, cantidad: 1, precio: m.precio_ref ?? 0 }])
    }
  }

  const cambiarCantidad = (id: string, v: string) => {
    const n = parseFloat(v.replace(',', '.'))
    if (isNaN(n) || n <= 0) return
    setItems(items.map(i => i.material.id === id ? { ...i, cantidad: n } : i))
  }

  const quitarItem = (id: string) => setItems(items.filter(i => i.material.id !== id))

  const total = items.reduce((s, i) => s + i.cantidad * i.precio, 0)
  const puedeGuardar = cliente.trim().length > 0 && items.length > 0

  const guardar = async () => {
    if (!puedeGuardar) return
    setSaving(true)
    setError('')
    try {
      await createPedidoCaja({
        cliente: cliente.trim(),
        telefono: telefono.trim() || undefined,
        direccion: direccion.trim() || undefined,
        fecha_entrega: fechaEntrega || undefined,
        observaciones: observaciones.trim() || undefined,
        items: items.map(i => ({ material_id: i.material.id, cantidad: i.cantidad, precio_unitario: i.precio })),
      })
      router.push('/caja/por-cobrar')
    } catch (e: any) {
      setError(e.message ?? 'Error al guardar')
      setSaving(false)
    }
  }

  return (
    <div style={{ minHeight: '100dvh', background: C.bg, color: C.text, fontFamily: "'Inter', system-ui, sans-serif", maxWidth: 480, margin: '0 auto', paddingBottom: 32 }}>
      {/* HEADER */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, position: 'sticky', top: 0, zIndex: 10 }}>
        <button onClick={() => router.back()} style={{ background: 'none', border: 'none', color: C.textMuted, fontSize: 22, cursor: 'pointer', lineHeight: 1, padding: 0 }}>←</button>
        <div style={{ fontSize: 17, fontWeight: 700 }}>Nuevo pedido</div>
      </div>

      <div style={{ padding: '16px 16px 0', display: 'flex', flexDirection: 'column', gap: 18 }}>

        {/* DATOS DEL CLIENTE */}
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1 }}>Cliente</div>
          {[
            { label: 'Nombre *', val: cliente, set: setCliente, placeholder: 'Nombre del cliente', type: 'text' },
            { label: 'Teléfono', val: telefono, set: setTelefono, placeholder: 'Sin teléfono', type: 'tel' },
            { label: 'Dirección', val: direccion, set: setDireccion, placeholder: 'Sin dirección', type: 'text' },
            { label: 'Fecha de entrega', val: fechaEntrega, set: setFechaEntrega, placeholder: '', type: 'date' },
          ].map(({ label, val, set, placeholder, type }) => (
            <div key={label}>
              <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 4 }}>{label}</div>
              <input type={type} value={val} onChange={e => set(e.target.value)} placeholder={placeholder}
                style={{ width: '100%', background: C.surfaceAlt, border: `1px solid ${C.border}`, borderRadius: 8, padding: '10px 12px', color: C.text, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                onFocus={e => (e.target.style.borderColor = C.accent)}
                onBlur={e => (e.target.style.borderColor = C.border)}
              />
            </div>
          ))}
        </div>

        {/* BUSCADOR DE MATERIALES */}
        <div>
          <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Materiales</div>
          <div style={{ position: 'relative' }}>
            <input ref={busRef} type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
              placeholder="Buscar material…"
              style={{ width: '100%', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: '12px 16px', color: C.text, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
              onFocus={e => (e.target.style.borderColor = C.accent)}
              onBlur={e => (e.target.style.borderColor = C.border)}
            />
            {loadingMats && <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)' }}><Spinner /></div>}
            {resultados.length > 0 && (
              <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: C.surfaceAlt, border: `1px solid ${C.border}`, borderRadius: 10, zIndex: 20, overflow: 'hidden', marginTop: 4 }}>
                {resultados.map(m => (
                  <button key={m.id} onClick={() => agregarItem(m)} style={{
                    width: '100%', padding: '10px 14px', background: 'none', border: 'none',
                    borderBottom: `1px solid ${C.border}`, cursor: 'pointer', textAlign: 'left',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}
                    onMouseEnter={e => (e.currentTarget.style.background = C.border)}
                    onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                  >
                    <div>
                      <div style={{ fontSize: 13, color: C.text }}>{m.nombre}</div>
                      <div style={{ fontSize: 11, color: C.textMuted }}>{m.unidad}</div>
                    </div>
                    {m.precio_ref ? <div style={{ fontSize: 13, color: C.accent }}>{fmt(m.precio_ref)}</div> : null}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ITEMS AGREGADOS */}
        {items.length > 0 && (
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' }}>
            {items.map((item, idx) => (
              <div key={item.material.id} style={{ padding: '12px 14px', borderBottom: idx < items.length - 1 ? `1px solid ${C.border}` : 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.material.nombre}</div>
                  <div style={{ fontSize: 11, color: C.textMuted }}>{fmt(item.precio)} / {item.material.unidad}</div>
                </div>
                <input
                  type="number" value={item.cantidad} min="0.01" step="0.01"
                  onChange={e => cambiarCantidad(item.material.id, e.target.value)}
                  style={{ width: 64, background: C.surfaceAlt, border: `1px solid ${C.border}`, borderRadius: 6, padding: '6px 8px', color: C.text, fontSize: 14, textAlign: 'center', outline: 'none' }}
                />
                <div style={{ fontSize: 13, fontWeight: 600, color: C.accent, minWidth: 70, textAlign: 'right' }}>
                  {fmt(item.cantidad * item.precio)}
                </div>
                <button onClick={() => quitarItem(item.material.id)} style={{ background: 'none', border: 'none', color: C.textMuted, fontSize: 18, cursor: 'pointer', padding: '0 4px' }}>×</button>
              </div>
            ))}
            <div style={{ padding: '12px 14px', borderTop: `1px solid ${C.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 13, color: C.textMuted }}>Total estimado</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: C.accent }}>{fmt(total)}</div>
            </div>
          </div>
        )}

        {/* OBSERVACIONES */}
        <div>
          <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Observaciones</div>
          <textarea value={observaciones} onChange={e => setObservaciones(e.target.value)} placeholder="Notas adicionales…" rows={2}
            style={{ width: '100%', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: '12px 14px', color: C.text, fontSize: 14, outline: 'none', resize: 'none', boxSizing: 'border-box' }}
            onFocus={e => (e.target.style.borderColor = C.accent)}
            onBlur={e => (e.target.style.borderColor = C.border)}
          />
        </div>

        {error && (
          <div style={{ background: C.redDim, border: `1px solid ${C.red}`, borderRadius: 10, padding: '12px 16px', color: C.red, fontSize: 13 }}>{error}</div>
        )}

        <button onClick={guardar} disabled={!puedeGuardar || saving} style={{
          padding: '16px', borderRadius: 12, border: 'none', cursor: puedeGuardar ? 'pointer' : 'not-allowed',
          background: puedeGuardar ? C.accent : C.surfaceAlt,
          color: puedeGuardar ? C.bg : C.textMuted,
          fontSize: 16, fontWeight: 700, opacity: saving ? 0.7 : 1,
        }}>
          {saving ? 'Guardando…' : 'Crear pedido'}
        </button>
      </div>
    </div>
  )
}
