// Lectura local (sin IA, sin tokens) de listas pegadas como texto, tipo:
//   25-115 CHAPA ACANALADA GALV. N° 25 x 1.10m x 9.50m UNI 120.295,7500 145.557,8600
// Devuelve null si el texto no tiene ese formato; ahí se usa el modelo como respaldo.

export interface ItemTexto { descripcion_original: string; precio: number; unidad: string | null }

const NUM = '\\d{1,3}(?:\\.\\d{3})*,\\d{2,4}'
const RE_LINEA = new RegExp(`^(.*?\\S)\\s+(?:([A-Za-z]{1,6})\\s+)?(${NUM})(?:\\s+(${NUM}))?\\s*$`)
const RE_UNIDAD = /^(UNI|UN|U|MT|MTS|ML|KG|KGS|M2|M3|LT|LTS|ROL|ROLLO|BOL|BOLSA|PAR|JGO|PZA)$/i

const aNumero = (s: string) => parseFloat(s.replace(/\./g, '').replace(',', '.'))

export function detectarIva(texto: string): boolean | null {
  const con = /iva\s+incluid|con\s+iva|c\/\s*iva|precios?\s+final/i.test(texto)
  const sin = /sin\s+iva|s\/\s*iva|\+\s*iva|neto/i.test(texto)
  return con && !sin ? true : sin && !con ? false : null
}

export function parseListaTexto(texto: string): { items: ItemTexto[]; incluyeIva: boolean | null; omitidas: string[] } | null {
  const items: ItemTexto[] = []
  const omitidas: string[] = []
  let conPrecio = 0
  let dosColumnas = 0
  let ivaPorColumnas = false

  for (const bruta of texto.split(/\r?\n/)) {
    const linea = bruta.trim()
    if (!linea) continue
    if (new RegExp(NUM).test(linea)) conPrecio++
    const m = RE_LINEA.exec(linea)
    if (!m) { if (new RegExp(NUM).test(linea)) omitidas.push(linea); continue }
    let desc = m[1]
    let unidad: string | null = null
    if (m[2] && RE_UNIDAD.test(m[2])) unidad = m[2].toUpperCase()
    else if (m[2]) desc = `${desc} ${m[2]}`
    desc = desc.replace(/^\d+(?:-\d+)+\s+/, '').replace(/\s+/g, ' ').trim()   // quita código "25-115"
    if (!desc || !/[a-zA-Z]{3}/.test(desc)) continue

    let precio = aNumero(m[3])
    if (m[4]) {
      // Dos columnas: solo se acepta si son sin IVA / con IVA (21% o 10,5%); se toma la de con IVA
      const b = aNumero(m[4])
      const r = b / precio
      if (!(Math.abs(r - 1.21) < 0.004 || Math.abs(r - 1.105) < 0.004)) { omitidas.push(linea); continue }
      precio = b
      dosColumnas++
    }
    if (!(precio > 0)) { omitidas.push(linea); continue }
    items.push({ descripcion_original: desc, precio, unidad })
  }

  ivaPorColumnas = dosColumnas > 0 && dosColumnas === items.length
  // Para fiarse del formato tiene que explicar la mayoría de las líneas que traen un precio
  if (items.length < 3 || items.length / Math.max(conPrecio, 1) < 0.6) return null
  return { items, incluyeIva: ivaPorColumnas ? true : detectarIva(texto), omitidas }
}

// Parte el texto en tandas de N líneas para que cada pedido al modelo entre en el tiempo límite
export function partirTexto(texto: string, lineasPorTanda = 30): string[] {
  const lineas = texto.split(/\r?\n/).filter(l => l.trim())
  const tandas: string[] = []
  for (let i = 0; i < lineas.length; i += lineasPorTanda) tandas.push(lineas.slice(i, i + lineasPorTanda).join('\n'))
  return tandas
}
