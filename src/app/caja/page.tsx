'use client'
export const dynamic = 'force-dynamic'
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  getResumenHoy,
  CATEGORIAS_INGRESO, CATEGORIAS_EGRESO,
  type CajaMov,
} from '@/lib/supabase'

// ─── COLORES ────────────────────────────────────────────────────────────────
const C = {
  bg: '#0F1117', surface: '#1A1D27', surfaceAlt: '#21263A', border: '#2A2F45',
  accent: '#F5A623', accentDim: '#3D2D0A',
  green: '#27AE60', greenDim: '#0A2615',
  red: '#E74C3C', redDim: '#2D0B09',
  blue: '#4A90E2', blueDim: '#0E2040',
  text: '#E8ECF4', textMuted: '#7B8299', textDim: '#4A5068',
}

// ─── HELPERS ────────────────────────────────────────────────────────────────
const fmt = (n: number) =>
  '$ ' + Math.round(n).toLocaleString('es-AR')

const fmtHora = (iso: string) => {
  const d = new Date(iso)
  return d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}

const fmtFechaHoy = () => {
  const d = new Date()
  return d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
}

// ─── COMPONENTES ────────────────────────────────────────────────────────────
function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
      <div style={{
        width: 32, height: 32, border: `3px solid ${C.border}`,
        borderTopColor: C.accent, borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
      }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

function TileMetric({ label, value, color, sub }: { label: string; value: string; color: string; sub?: string }) {
  return (
    <div style={{
      background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12,
      padding: '16px 18px', flex: 1, minWidth: 0,
    }}>
      <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color, lineHeight: 1.1 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: C.textMuted, marginTop: 4 }}>{sub}</div>}
    </div>
  )
}

function BtnAcceso({ icon, label, color, onClick }: { icon: string; label: string; color: string; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{
      background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12,
      padding: '14px 10px', display: 'flex', flexDirection: 'column', alignItems: 'center',
      gap: 6, cursor: 'pointer', flex: 1, minWidth: 0,
      transition: 'border-color 0.15s',
    }}
      onMouseEnter={e => (e.currentTarget.style.borderColor = color)}
      onMouseLeave={e => (e.currentTarget.style.borderColor = C.border)}
    >
      <span style={{ fontSize: 24 }}>{icon}</span>
      <span style={{ fontSize: 11, color: C.textMuted, textAlign: 'center', lineHeight: 1.3 }}>{label}</span>
    </button>
  )
}

function RowMov({ m }: { m: CajaMov }) {
  const esIngreso = m.tipo === 'ingreso'
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '10px 0', borderBottom: `1px solid ${C.border}`,
    }}>
      <div style={{
        width: 32, height: 32, borderRadius: 8, flexShrink: 0,
        background: esIngreso ? C.greenDim : C.redDim,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 16,
      }}>
        {esIngreso ? '↑' : '↓'}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {m.concepto}
        </div>
        <div style={{ fontSize: 11, color: C.textMuted }}>
          {m.categoria ?? m.medio_pago} · {fmtHora(m.created_at)}
        </div>
      </div>
      <div style={{
        fontSize: 15, fontWeight: 600,
        color: esIngreso ? C.green : C.red,
        whiteSpace: 'nowrap',
      }}>
        {esIngreso ? '+' : '−'}{fmt(m.monto)}
      </div>
    </div>
  )
}

// ─── PANTALLA PRINCIPAL ──────────────────────────────────────────────────────
export default function CajaHoy() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<Awaited<ReturnType<typeof getResumenHoy>> | null>(null)

  const cargar = useCallback(async () => {
    setLoading(true)
    try {
      setData(await getResumenHoy())
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { cargar() }, [cargar])

  const saldoColor = !data ? C.text : data.saldoActual >= 0 ? C.green : C.red

  return (
    <div style={{
      minHeight: '100dvh', background: C.bg, color: C.text,
      fontFamily: "'Inter', system-ui, sans-serif",
      maxWidth: 480, margin: '0 auto', padding: '0 0 80px',
    }}>
      {/* ── HEADER ── */}
      <div style={{
        background: C.surface, borderBottom: `1px solid ${C.border}`,
        padding: '14px 16px', position: 'sticky', top: 0, zIndex: 10,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: C.accent }}>Caja</div>
          <div style={{ fontSize: 12, color: C.textMuted, textTransform: 'capitalize' }}>{fmtFechaHoy()}</div>
        </div>
        <button
          onClick={cargar}
          style={{ background: 'none', border: 'none', color: C.textMuted, fontSize: 20, cursor: 'pointer', padding: 4 }}
          title="Actualizar"
        >↻</button>
      </div>

      <div style={{ padding: '16px 16px 0' }}>

        {loading ? <Spinner /> : !data ? null : (
          <>
            {/* ── SALDO DEL DÍA ── */}
            <div style={{
              background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14,
              padding: '20px 20px', marginBottom: 14, textAlign: 'center',
            }}>
              <div style={{ fontSize: 12, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                Saldo en caja
              </div>
              <div style={{ fontSize: 38, fontWeight: 800, color: saldoColor, letterSpacing: -1 }}>
                {fmt(data.saldoActual)}
              </div>
              {data.ultimoCierreFecha && (
                <div style={{ fontSize: 12, color: C.textMuted, marginTop: 6 }}>
                  Apertura {fmt(data.saldoApertura)} · cierre {data.ultimoCierreFecha}
                </div>
              )}
            </div>

            {/* ── MÉTRICAS ── */}
            <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
              <TileMetric label="Ingresos hoy" value={fmt(data.ingresos)} color={C.green} />
              <TileMetric label="Egresos hoy" value={fmt(data.egresos)} color={C.red} />
            </div>
            <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
              <TileMetric
                label="Pedidos pendientes"
                value={String(data.pedidosPendientes)}
                color={data.pedidosPendientes > 0 ? C.accent : C.textMuted}
                sub={data.pedidosPendientes > 0 ? 'Ver por cobrar →' : 'Sin pendientes'}
              />
              <TileMetric
                label="Movimientos hoy"
                value={String(data.movHoy.length)}
                color={C.blue}
              />
            </div>

            {/* ── ACCESOS RÁPIDOS ── */}
            <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
              Acciones rápidas
            </div>
            <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
              <BtnAcceso icon="💰" label="Nuevo movimiento" color={C.green} onClick={() => router.push('/caja/nuevo-movimiento')} />
              <BtnAcceso icon="📦" label="Nuevo pedido" color={C.accent} onClick={() => router.push('/caja/nuevo-pedido')} />
              <BtnAcceso icon="⏳" label="Por cobrar" color={C.blue} onClick={() => router.push('/caja/por-cobrar')} />
              <BtnAcceso icon="🔒" label="Cierre del día" color={C.red} onClick={() => router.push('/caja/cierre')} />
            </div>

            {/* ── MOVIMIENTOS DE HOY ── */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10
            }}>
              <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1 }}>
                Movimientos de hoy
              </div>
              <button
                onClick={() => router.push('/caja/historial')}
                style={{ background: 'none', border: 'none', color: C.accent, fontSize: 12, cursor: 'pointer' }}
              >
                Ver historial →
              </button>
            </div>

            {data.movHoy.length === 0 ? (
              <div style={{
                background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12,
                padding: '32px 16px', textAlign: 'center', color: C.textMuted, fontSize: 14,
              }}>
                Sin movimientos hoy.<br />
                <span style={{ fontSize: 12 }}>Registrá el primer ingreso o egreso.</span>
              </div>
            ) : (
              <div style={{
                background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12,
                padding: '0 16px',
              }}>
                {data.movHoy.map(m => <RowMov key={m.id} m={m} />)}
              </div>
            )}
          </>
        )}
      </div>

      {/* ── NAV BOTTOM ── */}
      <nav style={{
        position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 480,
        background: C.surface, borderTop: `1px solid ${C.border}`,
        display: 'flex', padding: '8px 0 12px',
      }}>
        {[
          { icon: '🏠', label: 'Hoy', path: '/caja', active: true },
          { icon: '📊', label: 'Resumen', path: '/caja/resumen', active: false },
          { icon: '📋', label: 'Historial', path: '/caja/historial', active: false },
          { icon: '⚙️', label: 'Ajustes', path: '/caja/ajustes', active: false },
        ].map(({ icon, label, path, active }) => (
          <button key={path} onClick={() => router.push(path)} style={{
            flex: 1, background: 'none', border: 'none', cursor: 'pointer',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
            color: active ? C.accent : C.textMuted,
          }}>
            <span style={{ fontSize: 20 }}>{icon}</span>
            <span style={{ fontSize: 10 }}>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
