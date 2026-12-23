'use client'
export const dynamic = 'force-dynamic'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CATEGORIAS_INGRESO, CATEGORIAS_EGRESO } from '@/lib/supabase'

const C = {
  bg: '#0F1117', surface: '#1A1D27', surfaceAlt: '#21263A', border: '#2A2F45',
  accent: '#F5A623', accentDim: '#3D2D0A',
  green: '#27AE60', greenDim: '#0A2615',
  red: '#E74C3C',
  text: '#E8ECF4', textMuted: '#7B8299',
}

const MEDIOS = ['efectivo', 'transferencia', 'débito', 'crédito', 'QR']

function SeccionLista({ titulo, items, color }: { titulo: string; items: string[]; color: string }) {
  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden', marginBottom: 14 }}>
      <div style={{ padding: '12px 16px', borderBottom: `1px solid ${C.border}`, fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1 }}>
        {titulo}
      </div>
      {items.map((item, idx) => (
        <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: idx < items.length - 1 ? `1px solid ${C.border}` : 'none' }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0 }} />
          <span style={{ fontSize: 14, color: C.text }}>{item}</span>
        </div>
      ))}
    </div>
  )
}

export default function Ajustes() {
  const router = useRouter()
  const [tab, setTab] = useState<'categorias' | 'medios' | 'info'>('categorias')

  return (
    <div style={{ minHeight: '100dvh', background: C.bg, color: C.text, fontFamily: "'Inter', system-ui, sans-serif", maxWidth: 480, margin: '0 auto', paddingBottom: 80 }}>
      {/* HEADER */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: '14px 16px', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 10 }}>Ajustes</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['categorias', 'medios', 'info'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '6px 14px', borderRadius: 20, cursor: 'pointer', fontSize: 12, fontWeight: 500,
              border: `1px solid ${tab === t ? C.accent : C.border}`,
              background: tab === t ? C.accentDim : C.surfaceAlt,
              color: tab === t ? C.accent : C.textMuted,
              textTransform: 'capitalize',
            }}>
              {t === 'categorias' ? 'Categorías' : t === 'medios' ? 'Medios de pago' : 'Info'}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: '16px 16px 0' }}>
        {tab === 'categorias' && (
          <>
            <SeccionLista titulo="Categorías de ingreso" items={CATEGORIAS_INGRESO} color={C.green} />
            <SeccionLista titulo="Categorías de egreso" items={CATEGORIAS_EGRESO} color={C.red} />
            <div style={{ background: C.accentDim, border: `1px solid ${C.accent}`, borderRadius: 10, padding: '12px 16px', fontSize: 12, color: C.accent }}>
              Las categorías se pueden extender en el código fuente editando CATEGORIAS_INGRESO y CATEGORIAS_EGRESO en supabase.ts
            </div>
          </>
        )}

        {tab === 'medios' && (
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' }}>
            <div style={{ padding: '12px 16px', borderBottom: `1px solid ${C.border}`, fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1 }}>
              Medios de pago disponibles
            </div>
            {MEDIOS.map((m, idx) => (
              <div key={m} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: idx < MEDIOS.length - 1 ? `1px solid ${C.border}` : 'none' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: C.accent, flexShrink: 0 }} />
                <span style={{ fontSize: 14, color: C.text, textTransform: 'capitalize' }}>{m}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'info' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              { label: 'Módulo', value: 'Caja y Pedidos' },
              { label: 'Sistema', value: 'El Obralista' },
              { label: 'Versión', value: '1.0.0' },
              { label: 'Base de datos', value: 'Supabase PostgreSQL' },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: '12px 16px', display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, color: C.textMuted }}>{label}</span>
                <span style={{ fontSize: 13, color: C.text, fontWeight: 500 }}>{value}</span>
              </div>
            ))}

            <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 11, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Navegación rápida</div>
              {[
                { label: '🏠 Inicio general', path: '/' },
                { label: '📄 Comprobantes', path: '/comprobantes/nuevo' },
                { label: '🚚 Jornada de reparto', path: '/jornada' },
                { label: '⚙️ Configuración empresa', path: '/config' },
              ].map(({ label, path }) => (
                <button key={path} onClick={() => router.push(path)} style={{
                  padding: '12px 16px', borderRadius: 10, border: `1px solid ${C.border}`,
                  background: C.surface, color: C.text, fontSize: 14, cursor: 'pointer',
                  textAlign: 'left',
                }}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* NAV BOTTOM */}
      <nav style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 480, background: C.surface, borderTop: `1px solid ${C.border}`, display: 'flex', padding: '8px 0 12px' }}>
        {[
          { icon: '🏠', label: 'Hoy', path: '/caja' },
          { icon: '📊', label: 'Resumen', path: '/caja/resumen' },
          { icon: '📋', label: 'Historial', path: '/caja/historial' },
          { icon: '⚙️', label: 'Ajustes', path: '/caja/ajustes', active: true },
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
