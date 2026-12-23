'use client'
export const dynamic = 'force-dynamic'
import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createCajaMov, CATEGORIAS_INGRESO, CATEGORIAS_EGRESO } from '@/lib/supabase'

const C = {
  bg: '#0F1117', surface: '#1A1D27', surfaceAlt: '#21263A', border: '#2A2F45',
  accent: '#F5A623', accentDim: '#3D2D0A',
  green: '#27AE60', greenDim: '#0A2615',
  red: '#E74C3C', redDim: '#2D0B09',
  text: '#E8ECF4', textMuted: '#7B8299', textDim: '#4A5068',
}

const MEDIOS = ['efectivo', 'transferencia', 'débito', 'crédito', 'QR']

// Formatea el input numérico como entero con separador de miles
function fmtInput(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  return Number(digits).toLocaleString('es-AR')
}

function parseMonto(display: string): number {
  return parseInt(display.replace(/\D/g, '') || '0', 10)
}

function NuevoMovimientoForm() {
  const router = useRouter()
  const params = useSearchParams()
  const [tipo, setTipo] = useState<'ingreso' | 'egreso'>('ingreso')
  const [montoDisplay, setMontoDisplay] = useState('')
  const [concepto, setConcepto] = useState('')
  const [categoria, setCategoria] = useState('')
  const [medio, setMedio] = useState('efectivo')
  const [pedidoId, setPedidoId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const m = params.get('monto')
    const c = params.get('concepto')
    const p = params.get('pedido_id')
    if (m) setMontoDisplay(fmtInput(m))
    if (c) setConcepto(c)
    if (p) setPedidoId(p)
    if (m || c) setCategoria('Cobros pendientes')
  }, [params])

  const categorias = tipo === 'ingreso' ? CATEGORIAS_INGRESO : CATEGORIAS_EGRESO
  const monto = parseMonto(montoDisplay)
  const puedeGuardar = monto > 0 && concepto.trim().length > 0

  const handleTipo = (t: 'ingreso' | 'egreso') => {
    setTipo(t)
    setCategoria('')
  }

  const handleMonto = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMontoDisplay(fmtInput(e.target.value))
  }

  const guardar = async () => {
    if (!puedeGuardar) return
    setSaving(true)
    setError('')
    try {
      await createCajaMov({
        tipo,
        concepto: concepto.trim(),
        monto,
        medio_pago: medio,
        categoria: categoria || null,
        fecha: new Date().toISOString().slice(0, 10),
        ...(pedidoId ? { pedido_id: pedidoId } as any : {}),
      })
      router.push('/caja')
    } catch (e: any) {
      setError(e.message ?? 'Error al guardar')
      setSaving(false)
    }
  }

  const colorTipo = tipo === 'ingreso' ? C.green : C.red
  const bgTipo = tipo === 'ingreso' ? C.greenDim : C.redDim

  return (
    <div style={{
      minHeight: '100dvh', background: C.bg, color: C.text,
      fontFamily: "'Inter', system-ui, sans-serif",
      maxWidth: 480, margin: '0 auto', paddingBottom: 32,
    }}>
      {/* HEADER */}
      <div style={{
        background: C.surface, borderBottom: `1px solid ${C.border}`,
        padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12,
        position: 'sticky', top: 0, zIndex: 10,
      }}>
        <button onClick={() => router.back()} style={{
          background: 'none', border: 'none', color: C.textMuted,
          fontSize: 22, cursor: 'pointer', lineHeight: 1, padding: 0,
        }}>←</button>
        <div style={{ fontSize: 17, fontWeight: 700 }}>Nuevo movimiento</div>
      </div>

      <div style={{ padding: '20px 16px', display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* TIPO */}
        <div style={{ display: 'flex', gap: 10 }}>
          {(['ingreso', 'egreso'] as const).map(t => (
            <button key={t} onClick={() => handleTipo(t)} style={{
              flex: 1, padding: '14px 0', borderRadius: 12, cursor: 'pointer',
              fontWeight: 700, fontSize: 15, textTransform: 'capitalize',
              border: `2px solid ${tipo === t ? (t === 'ingreso' ? C.green : C.red) : C.border}`,
              background: tipo === t ? (t === 'ingreso' ? C.greenDim : C.redDim) : C.surface,
              color: tipo === t ? (t === 'ingreso' ? C.green : C.red) : C.textMuted,
              transition: 'all 0.15s',
            }}>
              {t === 'ingreso' ? '↑ Ingreso' : '↓ Egreso'}
            </button>
          ))}
        </div>

        {/* MONTO */}
        <div>
          <label style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, display: 'block', marginBottom: 8 }}>
            Monto
          </label>
          <div style={{
            background: C.surface, border: `1px solid ${monto > 0 ? colorTipo : C.border}`,
            borderRadius: 12, padding: '0 16px',
            display: 'flex', alignItems: 'center', gap: 8,
            transition: 'border-color 0.15s',
          }}>
            <span style={{ fontSize: 22, color: colorTipo, fontWeight: 700 }}>$</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={montoDisplay}
              onChange={handleMonto}
              autoFocus
              style={{
                flex: 1, background: 'none', border: 'none', outline: 'none',
                fontSize: 28, fontWeight: 700, color: colorTipo, padding: '14px 0',
                width: '100%',
              }}
            />
          </div>
        </div>

        {/* CONCEPTO */}
        <div>
          <label style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, display: 'block', marginBottom: 8 }}>
            Concepto *
          </label>
          <input
            type="text"
            placeholder="Ej: Venta cemento Portland"
            value={concepto}
            onChange={e => setConcepto(e.target.value)}
            style={{
              width: '100%', background: C.surface, border: `1px solid ${C.border}`,
              borderRadius: 12, padding: '14px 16px', color: C.text, fontSize: 15,
              outline: 'none', boxSizing: 'border-box',
            }}
            onFocus={e => (e.target.style.borderColor = colorTipo)}
            onBlur={e => (e.target.style.borderColor = C.border)}
          />
        </div>

        {/* CATEGORÍA */}
        <div>
          <label style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, display: 'block', marginBottom: 8 }}>
            Categoría
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {categorias.map(cat => (
              <button key={cat} onClick={() => setCategoria(categoria === cat ? '' : cat)} style={{
                padding: '8px 14px', borderRadius: 20, cursor: 'pointer',
                fontSize: 13, fontWeight: 500,
                border: `1px solid ${categoria === cat ? colorTipo : C.border}`,
                background: categoria === cat ? bgTipo : C.surface,
                color: categoria === cat ? colorTipo : C.textMuted,
                transition: 'all 0.15s',
              }}>
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* MEDIO DE PAGO */}
        <div>
          <label style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, display: 'block', marginBottom: 8 }}>
            Medio de pago
          </label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {MEDIOS.map(m => (
              <button key={m} onClick={() => setMedio(m)} style={{
                padding: '8px 14px', borderRadius: 20, cursor: 'pointer',
                fontSize: 13, fontWeight: 500, textTransform: 'capitalize',
                border: `1px solid ${medio === m ? C.accent : C.border}`,
                background: medio === m ? C.accentDim : C.surface,
                color: medio === m ? C.accent : C.textMuted,
                transition: 'all 0.15s',
              }}>
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* ERROR */}
        {error && (
          <div style={{
            background: C.redDim, border: `1px solid ${C.red}`, borderRadius: 10,
            padding: '12px 16px', color: C.red, fontSize: 13,
          }}>
            {error}
          </div>
        )}

        {/* BOTÓN GUARDAR */}
        <button
          onClick={guardar}
          disabled={!puedeGuardar || saving}
          style={{
            padding: '16px', borderRadius: 12, border: 'none', cursor: puedeGuardar ? 'pointer' : 'not-allowed',
            background: puedeGuardar ? colorTipo : C.surfaceAlt,
            color: puedeGuardar ? '#fff' : C.textMuted,
            fontSize: 16, fontWeight: 700,
            opacity: saving ? 0.7 : 1,
            transition: 'all 0.15s',
          }}
        >
          {saving ? 'Guardando…' : `Registrar ${tipo}`}
        </button>

      </div>
    </div>
  )
}

export default function NuevoMovimiento() {
  return <Suspense fallback={null}><NuevoMovimientoForm /></Suspense>
}
