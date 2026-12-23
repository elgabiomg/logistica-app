'use client'
export const dynamic = 'force-dynamic'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { getPedidosPorCobrar, type PedidoPorCobrar, type EstadoPedido } from '@/lib/supabase'

const C = {
  bg: '#0F1117', surface: '#1A1D27', surfaceAlt: '#21263A', border: '#2A2F45',
  accent: '#F5A623', accentDim: '#3D2D0A',
  green: '#27AE60', greenDim: '#0A2615',
  red: '#E74C3C', redDim: '#2D0B09',
  blue: '#4A90E2', blueDim: '#0E2040',
  text: '#E8ECF4', textMuted: '#7B8299', textDim: '#4A5068',
}

const fmt = (n: number) => n > 0 ? '$ ' + Math.round(n).toLocaleString('es-AR') : '—'

const ESTADO_COLOR: Record<EstadoPedido, string> = {
  pendiente: C.blue, preparacion: C.accent, urgente: C.red,
  entregado: C.green, atrasado: '#8E44AD', cancelado: C.textMuted,
}
const ESTADO_LABEL: Record<EstadoPedido, string> = {
  pendiente: 'Pendiente', preparacion: 'En preparación', urgente: 'Urgente',
  entregado: 'Entregado', atrasado: 'Atrasado', cancelado: 'Cancelado',
}

function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
      <div style={{ width: 28, height: 28, border: `3px solid ${C.border}`, borderTopColor: C.accent, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

export default function PorCobrar() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [pedidos, setPedidos] = useState<PedidoPorCobrar[]>([])
  const [filtro, setFiltro] = useState<'todos' | 'pendiente' | 'entregado'>('todos')

  useEffect(() => {
    getPedidosPorCobrar().then(setPedidos).catch(console.error).finally(() => setLoading(false))
  }, [])

  const filtrados = pedidos.filter(p => filtro === 'todos' || p.estado === filtro)
  const totalPendiente = filtrados.reduce((s, p) => s + p.total_estimado, 0)

  return (
    <div style={{ minHeight: '100dvh', background: C.bg, color: C.text, fontFamily: "'Inter', system-ui, sans-serif", maxWidth: 480, margin: '0 auto', paddingBottom: 32 }}>
      {/* HEADER */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, position: 'sticky', top: 0, zIndex: 10 }}>
        <button onClick={() => router.back()} style={{ background: 'none', border: 'none', color: C.textMuted, fontSize: 22, cursor: 'pointer', lineHeight: 1, padding: 0 }}>←</button>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 17, fontWeight: 700 }}>Por cobrar</div>
          {!loading && <div style={{ fontSize: 12, color: C.textMuted }}>{pedidos.length} pedidos · {fmt(totalPendiente)}</div>}
        </div>
        <button onClick={() => router.push('/caja/nuevo-pedido')} style={{ background: C.accentDim, border: `1px solid ${C.accent}`, borderRadius: 8, padding: '6px 12px', color: C.accent, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
          + Pedido
        </button>
      </div>

      <div style={{ padding: '16px 16px 0' }}>
        {/* FILTROS */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          {(['todos', 'pendiente', 'entregado'] as const).map(f => (
            <button key={f} onClick={() => setFiltro(f)} style={{
              padding: '7px 16px', borderRadius: 20, cursor: 'pointer', fontSize: 13, fontWeight: 500,
              border: `1px solid ${filtro === f ? C.accent : C.border}`,
              background: filtro === f ? C.accentDim : C.surface,
              color: filtro === f ? C.accent : C.textMuted,
              textTransform: 'capitalize',
            }}>
              {f === 'todos' ? 'Todos' : f === 'pendiente' ? 'Pendientes' : 'Entregados'}
            </button>
          ))}
        </div>

        {loading ? <Spinner /> : filtrados.length === 0 ? (
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '40px 16px', textAlign: 'center', color: C.textMuted }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>✅</div>
            <div style={{ fontSize: 15 }}>Sin pedidos pendientes</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtrados.map(p => {
              const color = ESTADO_COLOR[p.estado] || C.textMuted
              return (
                <div key={p.id} style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 2 }}>{p.cliente}</div>
                      <div style={{ fontSize: 12, color: C.textMuted }}>{p.codigo}{p.direccion ? ` · ${p.direccion}` : ''}</div>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 600, background: color + '22', color, padding: '3px 10px', borderRadius: 20, whiteSpace: 'nowrap' }}>
                      {ESTADO_LABEL[p.estado]}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: 12, color: C.textMuted }}>
                      {p.fecha_entrega ? `Entrega: ${p.fecha_entrega}` : 'Sin fecha'}
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: p.total_estimado > 0 ? C.accent : C.textMuted }}>
                      {fmt(p.total_estimado)}
                    </div>
                  </div>
                  {p.total_estimado > 0 && (
                    <button
                      onClick={() => router.push(`/caja/nuevo-movimiento?pedido_id=${p.id}&monto=${Math.round(p.total_estimado)}&concepto=${encodeURIComponent('Cobro pedido ' + p.codigo + ' - ' + p.cliente)}`)}
                      style={{ marginTop: 10, width: '100%', padding: '10px', borderRadius: 8, border: `1px solid ${C.green}`, background: C.greenDim, color: C.green, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                    >
                      Registrar cobro
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
