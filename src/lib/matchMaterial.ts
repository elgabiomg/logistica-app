// Enlace de ítems de una lista de precios con materiales del catálogo.
// Prioriza precisión: medidas/números deben coincidir; ante empate o duda devuelve null.

export interface MatCand { id: string; nombre: string; proveedor_id?: string | null }
export interface MatPrep extends MatCand { norm: string; nums: Nums; palabras: string[] }
interface Nums { todos: string[]; sinKg: string[]; kg: string[] }

const STOP = new Set(['x', 'de', 'del', 'la', 'el', 'y', 'con', 'para', 'por', 'en', 'mm', 'cm', 'mt', 'mts', 'm',
  'kg', 'kgs', 'k', 'lt', 'lts', 'l', 'u', 'un', 'und', 'unid', 'c', 's', 'iva', 'aprox', 'approx'])

export function normalizar(s: string): string {
  return s.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\(\s*\+?\s*iva[^)]*\)/g, ' ')
    .replace(/[º°ª]/g, '')
    .replace(/\bn(?:ro|r)?\.?\s*(?=\d)/g, 'n ')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[^a-z0-9./]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const canon = (n: string) => (n.includes('/') ? n : String(parseFloat(n)))

function numeros(norm: string): Nums {
  const todos: string[] = [], sinKg: string[] = [], kg: string[] = []
  const re = /(\d+(?:\.\d+)?(?:\/\d+)?)(\s*k(?:g|gs|ilos?)?(?![a-z]))?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(norm))) {
    const n = canon(m[1])
    todos.push(n)
    ;(m[2] ? kg : sinKg).push(n)
  }
  return { todos, sinKg, kg }
}

function palabras(norm: string): string[] {
  return norm.replace(/\d+(?:\.\d+)?(?:\/\d+)?/g, ' ').split(/[^a-z]+/).filter(w => w.length >= 2 && !STOP.has(w))
}

export function prepararCandidatos(mats: MatCand[]): MatPrep[] {
  return mats.map(m => {
    const norm = normalizar(m.nombre)
    return { ...m, norm, nums: numeros(norm), palabras: palabras(norm) }
  })
}

const iguales = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|')

const palabraIgual = (a: string, b: string) =>
  a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)))

export function matchMaterial(desc: string, cands: MatPrep[], proveedorId?: string): { id: string; confianza: 'alta' | 'media' } | null {
  const norm = normalizar(desc)
  const nums = numeros(norm)
  const pals = palabras(norm)
  let mejor: { id: string; score: number } | null = null
  let empate = false
  for (const c of cands) {
    if (c.norm === norm) return { id: c.id, confianza: 'alta' }
    const numsOk = iguales(nums.todos, c.nums.todos) ||
      ((nums.kg.length === 0 || c.nums.kg.length === 0) && iguales(nums.sinKg, c.nums.sinKg))
    if (!numsOk || !pals.length || !c.palabras.length) continue
    const hits = pals.filter(w => c.palabras.some(v => palabraIgual(w, v))).length
    let score = (2 * hits) / (pals.length + c.palabras.length)
    if (score < 0.6) continue
    if (proveedorId && c.proveedor_id === proveedorId) score += 0.02
    if (!mejor || score > mejor.score + 1e-9) { mejor = { id: c.id, score }; empate = false }
    else if (Math.abs(score - mejor.score) <= 1e-9 && c.id !== mejor.id) empate = true
  }
  if (!mejor || empate) return null
  return { id: mejor.id, confianza: mejor.score >= 0.85 ? 'alta' : 'media' }
}

// Búsqueda para el selector manual: ordena por cuántas palabras y medidas coinciden.
export function buscarMateriales(query: string, cands: MatPrep[], limite = 8): MatPrep[] {
  const norm = normalizar(query)
  const nums = numeros(norm).todos
  const pals = palabras(norm)
  if (!pals.length && !nums.length) return []
  const puntuados: Array<{ c: MatPrep; s: number }> = []
  for (const c of cands) {
    const hp = pals.filter(w => c.palabras.some(v => palabraIgual(w, v))).length
    if (pals.length && hp === 0) continue
    const hn = nums.filter(n => c.nums.todos.includes(n)).length
    puntuados.push({ c, s: hp * 2 + hn - c.nums.todos.filter(n => !nums.includes(n)).length * 0.1 })
  }
  return puntuados.sort((a, b) => b.s - a.s || a.c.nombre.length - b.c.nombre.length).slice(0, limite).map(p => p.c)
}
