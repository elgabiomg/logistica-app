'use client'
export const dynamic = 'force-dynamic'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { getResumenHoy, createCierreDia, getCierreDia } from '@/lib/supabase'

const C = {
  bg: '#0F1117', surface: '#1A1D27', surfaceAlt: '#21263A', border: '#2A2F45',
  accent: '#F5A623', accentDim: '#3D2D0A',
  green: '#27AE60', greenDim: '#0A2615',
  red: '#E74C3C', redDim: '#2D0B09',
  blue: '#4A90E2', blueDim: '#0E2040',
  text: '#E8ECF4', textMuted: '#7B8299', textDim: '#4A5068',
}

const fmt = (n: number) => '$ ' + Math.round(n).toLocaleString('es-AR')

function FilaResumen({ label, value, color, grande }: { label: string; value: string; color?: string; grande?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: `1px solid ${C.border}` }}>
      <div style={{ fontSize: grande ? 15 : 13, color: grande ? C.text : C.textMuted, fontWeight: grande ? 700 : 400 }}>{label}</div>
      <div style={{ fontSize: grande ? 18 : 14, fontWeight: grande ? 800 : 600, color: color ?? C.text }}>{value}</div>
    </div>
  )
}

function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
      <div style={{ width: 28, height: 28, border: `3px solid ${C.border}`, borderTopColor: C.accent, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

export default function CierreDia() {
  const router = useRouter()
  const hoy = new Date().toISOString().slice(0, 10)
  const [loading, setLoading] = useState(true)
  const [resumen, setResumen] = useState<Awaited<ReturnType<typeof getResumenHoy>> | null>(null)
  const [cierreExistente, setCierreExistente] = useState(false)
  const [notas, setNotas] = useState('')
  const [saving, setSaving] = useState(false)
  const [cerrado, setCerrado] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getResumenHoy(), getCierreDia(hoy)]).then(([res, cierre]) => {
      setResumen(res)
      if (cierre) { setCierreExistente(true); setCerrado(true) }
    }).catch(console.error).finally(() => setLoading(false))
  }, [hoy])

  const saldoCierre = resumen ? resumen.saldoActual : 0

  const cerrarDia = async () => {
    if (!resumen) return
    setSaving(true)
    setError('')
    try {
      await createCierreDia({
        fecha: hoy,
        saldo_apertura: resumen.saldoApertura,
        total_ingresos: resumen.ingresos,
        total_egresos: resumen.egresos,
        saldo_cierre: saldoCierre,
        notas: notas.trim() || undefined,
      })
      setCerrado(true)
    } catch (e: any) {
      setError(e.message ?? 'Error al cerrar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ minHeight: '100dvh', background: C.bg, color: C.text, fontFamily: "'Inter', system-ui, sans-serif", maxWidth: 480, margin: '0 auto', paddingBottom: 32 }}>
      {/* HEADER */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, position: 'sticky', top: 0, zIndex: 10 }}>
        <button onClick={() => router.back()} style={{ background: 'none', border: 'none', color: C.textMuted, fontSize: 22, cursor: 'pointer', lineHeight: 1, padding: 0 }}>←</button>
        <div>
          <div style={{ fontSize: 17, fontWeight: 700 }}>Cierre del día</div>
          <div style={{ fontSize: 12, color: C.textMuted }}>{hoy}</div>
        </div>
      </div>

      <div style={{ padding: '20px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {loading ? <Spinner /> : !resumen ? null : cerrado ? (
          /* ── YA CERRADO ── */
          <div style={{ background: C.greenDim, border: `1px solid ${C.green}`, borderRadius: 14, padding: '28px 20px', textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: C.green, marginBottom: 6 }}>
              {cierreExistente ? 'Día ya cerrado' : 'Día cerrado correctamente'}
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, color: C.text, marginBottom: 4 }}>{fmt(saldoCierre)}</div>
            <div style={{ fontSize: 13, color: C.textMuted }}>Saldo de cierre registrado</div>
            <button onClick={() => router.push('/caja')} style={{ marginTop: 20, padding: '12px 32px', borderRadius: 10, border: 'none', background: C.accent, color: C.bg, fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
              Volver al inicio
            </button>
          </div>
        ) : (
          <>
            {/* RESUMEN DEL DÍA */}
            <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '0 16px' }}>
              <FilaResumen label="Saldo de apertura" value={fmt(resumen.saldoApertura)} />
              <FilaResumen label="Ingresos del día" value={`+ ${fmt(resumen.ingresos)}`} color={C.green} />
              <FilaResumen label="Egresos del día" value={`− ${fmt(resumen.egresos)}`} color={C.red} />
              <FilaResumen label="Movimientos" value={String(resumen.movHoy.length)} />
              <FilaResumen label="Saldo de cierre" value={fmt(saldoCierre)} color={saldoCierre >= 0 ? C.green : C.red} grande />
            </div>

            {/* DETALLE MOVIMIENTOS */}
            {resumen.movHoy.length > 0 && (
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '14px 16px' }}>
                <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>Movimientos de hoy</div>
                {resumen.movHoy.map(m => (
                  <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: `1px solid ${C.border}`, fontSize: 13 }}>
                    <span style={{ color: C.textMuted, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.concepto}</span>
                    <span style={{ marginLeft: 8, fontWeight: 600, color: m.tipo === 'ingreso' ? C.green : C.red, whiteSpace: 'nowrap' }}>
                      {m.tipo === 'ingreso' ? '+' : '−'}{fmt(m.monto)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* NOTAS */}
            <div>
              <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Notas del cierre</div>
              <textarea value={notas} onChange={e => setNotas(e.target.value)} placeholder="Observaciones opcionales…" rows={2}
                style={{ width: '100%', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: '12px 14px', color: C.text, fontSize: 14, outline: 'none', resize: 'none', boxSizing: 'border-box' }}
                onFocus={e => (e.target.style.borderColor = C.accent)}
                onBlur={e => (e.target.style.borderColor = C.border)}
              />
            </div>

            {error && (
              <div style={{ background: C.redDim, border: `1px solid ${C.red}`, borderRadius: 10, padding: '12px 16px', color: C.red, fontSize: 13 }}>{error}</div>
            )}

            <button onClick={cerrarDia} disabled={saving} style={{
              padding: '16px', borderRadius: 12, border: 'none', cursor: 'pointer',
              background: C.red, color: '#fff', fontSize: 16, fontWeight: 700, opacity: saving ? 0.7 : 1,
            }}>
              {saving ? 'Cerrando…' : '🔒 Cerrar el día'}
            </button>

            <div style={{ fontSize: 12, color: C.textMuted, textAlign: 'center' }}>
              Esta acción registra el saldo final del día. Podés seguir agregando movimientos mañana.
            </div>
          </>
        )}
      </div>
    </div>
  )
}
