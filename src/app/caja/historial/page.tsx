'use client'
export const dynamic = 'force-dynamic'
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { getHistorialCaja, type CajaMov } from '@/lib/supabase'

const C = {
  bg: '#0F1117', surface: '#1A1D27', surfaceAlt: '#21263A', border: '#2A2F45',
  accent: '#F5A623', accentDim: '#3D2D0A',
  green: '#27AE60', greenDim: '#0A2615',
  red: '#E74C3C', redDim: '#2D0B09',
  text: '#E8ECF4', textMuted: '#7B8299',
}

const fmt = (n: number) => '$ ' + Math.round(n).toLocaleString('es-AR')

function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}>
      <div style={{ width: 24, height: 24, border: `3px solid ${C.border}`, borderTopColor: C.accent, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

const PAGE = 30

export default function Historial() {
  const router = useRouter()
  const hoy = new Date().toISOString().slice(0, 10)
  const hace30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)

  const [loading, setLoading] = useState(true)
  const [movs, setMovs] = useState<CajaMov[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [filtroTipo, setFiltroTipo] = useState('todos')
  const [desde, setDesde] = useState(hace30)
  const [hasta, setHasta] = useState(hoy)

  const cargar = useCallback(async (off = 0, replace = true) => {
    setLoading(true)
    try {
      const r = await getHistorialCaja({ desde, hasta, tipo: filtroTipo, limit: PAGE, offset: off })
      setMovs(prev => replace ? r.data : [...prev, ...r.data])
      setTotal(r.total)
      setOffset(off + r.data.length)
    } finally {
      setLoading(false)
    }
  }, [desde, hasta, filtroTipo])

  useEffect(() => { cargar(0, true) }, [cargar])

  const hayMas = movs.length < total

  // Agrupar por fecha
  const grupos: Record<string, CajaMov[]> = {}
  movs.forEach(m => {
    grupos[m.fecha] = grupos[m.fecha] || []
    grupos[m.fecha].push(m)
  })
  const fechas = Object.keys(grupos).sort((a, b) => b.localeCompare(a))

  return (
    <div style={{ minHeight: '100dvh', background: C.bg, color: C.text, fontFamily: "'Inter', system-ui, sans-serif", maxWidth: 480, margin: '0 auto', paddingBottom: 80 }}>
      {/* HEADER */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: '14px 16px', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 10 }}>Historial</div>
        {/* FILTROS */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          {(['todos', 'ingreso', 'egreso'] as const).map(t => (
            <button key={t} onClick={() => setFiltroTipo(t)} style={{
              padding: '5px 12px', borderRadius: 20, cursor: 'pointer', fontSize: 12, fontWeight: 500,
              border: `1px solid ${filtroTipo === t ? C.accent : C.border}`,
              background: filtroTipo === t ? C.accentDim : C.surfaceAlt,
              color: filtroTipo === t ? C.accent : C.textMuted,
              textTransform: 'capitalize',
            }}>
              {t === 'todos' ? 'Todos' : t === 'ingreso' ? 'Ingresos' : 'Egresos'}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {[{ label: 'Desde', val: desde, set: setDesde }, { label: 'Hasta', val: hasta, set: setHasta }].map(({ label, val, set }) => (
            <div key={label} style={{ flex: 1 }}>
              <div style={{ fontSize: 10, color: C.textMuted, marginBottom: 3 }}>{label}</div>
              <input type="date" value={val} onChange={e => set(e.target.value)}
                style={{ width: '100%', background: C.surfaceAlt, border: `1px solid ${C.border}`, borderRadius: 7, padding: '6px 10px', color: C.text, fontSize: 12, outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding: '12px 16px 0' }}>
        {!loading && <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 10 }}>{total} movimientos</div>}

        {loading && movs.length === 0 ? <Spinner /> : fechas.length === 0 ? (
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '32px 16px', textAlign: 'center', color: C.textMuted }}>
            Sin movimientos en el período seleccionado
          </div>
        ) : (
          <>
            {fechas.map(fecha => {
              const ms = grupos[fecha]
              const totDia = ms.reduce((s, m) => s + (m.tipo === 'ingreso' ? 1 : -1) * Number(m.monto), 0)
              return (
                <div key={fecha} style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>
                    <span>{fecha}</span>
                    <span style={{ color: totDia >= 0 ? C.green : C.red, fontWeight: 600 }}>{totDia >= 0 ? '+' : ''}{fmt(totDia)}</span>
                  </div>
                  <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' }}>
                    {ms.map((m, idx) => (
                      <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderBottom: idx < ms.length - 1 ? `1px solid ${C.border}` : 'none' }}>
                        <div style={{ width: 28, height: 28, borderRadius: 7, flexShrink: 0, background: m.tipo === 'ingreso' ? C.greenDim : C.redDim, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>
                          {m.tipo === 'ingreso' ? '↑' : '↓'}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, color: C.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.concepto}</div>
                          <div style={{ fontSize: 11, color: C.textMuted }}>{m.categoria || m.medio_pago}</div>
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: m.tipo === 'ingreso' ? C.green : C.red, whiteSpace: 'nowrap' }}>
                          {m.tipo === 'ingreso' ? '+' : '−'}{fmt(m.monto)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}

            {hayMas && (
              <button onClick={() => cargar(offset, false)} disabled={loading} style={{ width: '100%', padding: '12px', borderRadius: 10, border: `1px solid ${C.border}`, background: C.surface, color: C.textMuted, fontSize: 14, cursor: 'pointer', marginBottom: 8 }}>
                {loading ? 'Cargando…' : `Ver más (${total - movs.length} restantes)`}
              </button>
            )}
          </>
        )}
      </div>

      {/* NAV BOTTOM */}
      <nav style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 480, background: C.surface, borderTop: `1px solid ${C.border}`, display: 'flex', padding: '8px 0 12px' }}>
        {[
          { icon: '🏠', label: 'Hoy', path: '/caja' },
          { icon: '📊', label: 'Resumen', path: '/caja/resumen' },
          { icon: '📋', label: 'Historial', path: '/caja/historial', active: true },
          { icon: '⚙️', label: 'Ajustes', path: '/caja/ajustes' },
        ].map(({ icon, label, path, active }) => (
          <button key={path} onClick={() => router.push(path)} style={{ flex: 1, background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, color: active ? C.accent : C.textMuted }}>
            <span style={{ fontSize: 20 }}>{icon}</span>
            <span style={{ fontSize: 10 }}>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
