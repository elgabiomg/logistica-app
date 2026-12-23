'use client'
export const dynamic = 'force-dynamic'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { getResumenMes } from '@/lib/supabase'

const C = {
  bg: '#0F1117', surface: '#1A1D27', surfaceAlt: '#21263A', border: '#2A2F45',
  accent: '#F5A623', accentDim: '#3D2D0A',
  green: '#27AE60', greenDim: '#0A2615',
  red: '#E74C3C', redDim: '#2D0B09',
  blue: '#4A90E2',
  text: '#E8ECF4', textMuted: '#7B8299',
}

const fmt = (n: number) => '$ ' + Math.round(n).toLocaleString('es-AR')
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

function BarraCategoria({ label, monto, total, color }: { label: string; monto: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((monto / total) * 100) : 0
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
        <span style={{ color: C.textMuted }}>{label}</span>
        <span style={{ color: C.text, fontWeight: 600 }}>{fmt(monto)} <span style={{ color: C.textMuted }}>({pct}%)</span></span>
      </div>
      <div style={{ background: C.border, borderRadius: 4, height: 6 }}>
        <div style={{ width: `${pct}%`, background: color, borderRadius: 4, height: 6, transition: 'width 0.4s ease' }} />
      </div>
    </div>
  )
}

function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}>
      <div style={{ width: 24, height: 24, border: `3px solid ${C.border}`, borderTopColor: C.accent, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

export default function Resumen() {
  const router = useRouter()
  const hoy = new Date()
  const [año, setAño] = useState(hoy.getFullYear())
  const [mes, setMes] = useState(hoy.getMonth() + 1)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<Awaited<ReturnType<typeof getResumenMes>> | null>(null)

  useEffect(() => {
    setLoading(true)
    getResumenMes(año, mes).then(setData).finally(() => setLoading(false))
  }, [año, mes])

  const prevMes = () => { if (mes === 1) { setMes(12); setAño(a => a - 1) } else setMes(m => m - 1) }
  const nextMes = () => {
    const ahora = new Date()
    if (año === ahora.getFullYear() && mes === ahora.getMonth() + 1) return
    if (mes === 12) { setMes(1); setAño(a => a + 1) } else setMes(m => m + 1)
  }

  const ingrCats = data ? Object.entries(data.porCategoria).filter(([k]) =>
    ['Ventas contado','Ventas a crédito','Cobros pendientes','Otros ingresos'].includes(k)
  ) : []
  const egrCats = data ? Object.entries(data.porCategoria).filter(([k]) =>
    !['Ventas contado','Ventas a crédito','Cobros pendientes','Otros ingresos'].includes(k)
  ) : []

  return (
    <div style={{ minHeight: '100dvh', background: C.bg, color: C.text, fontFamily: "'Inter', system-ui, sans-serif", maxWidth: 480, margin: '0 auto', paddingBottom: 80 }}>
      {/* HEADER */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: '14px 16px', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 10 }}>Resumen</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button onClick={prevMes} style={{ background: C.surfaceAlt, border: 'none', borderRadius: 8, padding: '6px 14px', color: C.text, fontSize: 18, cursor: 'pointer' }}>‹</button>
          <span style={{ fontSize: 15, fontWeight: 600 }}>{MESES[mes - 1]} {año}</span>
          <button onClick={nextMes} style={{ background: C.surfaceAlt, border: 'none', borderRadius: 8, padding: '6px 14px', color: C.text, fontSize: 18, cursor: 'pointer', opacity: (año === hoy.getFullYear() && mes === hoy.getMonth() + 1) ? 0.3 : 1 }}>›</button>
        </div>
      </div>

      <div style={{ padding: '16px 16px 0' }}>
        {loading ? <Spinner /> : !data ? null : (
          <>
            {/* TILES PRINCIPALES */}
            <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
              <div style={{ flex: 1, background: C.greenDim, border: `1px solid ${C.green}`, borderRadius: 12, padding: '14px 16px' }}>
                <div style={{ fontSize: 11, color: C.green, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>Ingresos</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: C.green }}>{fmt(data.ingresos)}</div>
              </div>
              <div style={{ flex: 1, background: C.redDim, border: `1px solid ${C.red}`, borderRadius: 12, padding: '14px 16px' }}>
                <div style={{ fontSize: 11, color: C.red, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>Egresos</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: C.red }}>{fmt(data.egresos)}</div>
              </div>
            </div>

            {/* BALANCE */}
            <div style={{ background: C.surface, border: `1px solid ${data.balance >= 0 ? C.green : C.red}`, borderRadius: 12, padding: '16px 20px', textAlign: 'center', marginBottom: 14 }}>
              <div style={{ fontSize: 12, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>Balance del mes</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: data.balance >= 0 ? C.green : C.red }}>
                {data.balance >= 0 ? '+' : ''}{fmt(data.balance)}
              </div>
              <div style={{ fontSize: 12, color: C.textMuted, marginTop: 4 }}>{data.total} movimientos</div>
            </div>

            {/* BARRAS DE INGRESOS */}
            {ingrCats.length > 0 && (
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '14px 16px', marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>Ingresos por categoría</div>
                {ingrCats.map(([k, v]) => <BarraCategoria key={k} label={k} monto={v} total={data.ingresos} color={C.green} />)}
              </div>
            )}

            {/* BARRAS DE EGRESOS */}
            {egrCats.length > 0 && (
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '14px 16px', marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>Egresos por categoría</div>
                {egrCats.map(([k, v]) => <BarraCategoria key={k} label={k} monto={v} total={data.egresos} color={C.red} />)}
              </div>
            )}

            {data.total === 0 && (
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '32px 16px', textAlign: 'center', color: C.textMuted }}>
                Sin movimientos en {MESES[mes - 1]} {año}
              </div>
            )}
          </>
        )}
      </div>

      {/* NAV BOTTOM */}
      <nav style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 480, background: C.surface, borderTop: `1px solid ${C.border}`, display: 'flex', padding: '8px 0 12px' }}>
        {[
          { icon: '🏠', label: 'Hoy', path: '/caja' },
          { icon: '📊', label: 'Resumen', path: '/caja/resumen', active: true },
          { icon: '📋', label: 'Historial', path: '/caja/historial' },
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
