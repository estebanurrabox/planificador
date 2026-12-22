import ExcelJS from 'exceljs'
import type {
  CardioEtapa,
  DatosEvaluacion,
  EstadoMovimiento,
  FuerzaPatron,
  MovimientoPatron,
  ResumenDatos,
} from '@/lib/types/database'

export interface ParseResult {
  datos: DatosEvaluacion | null
  errores: string[]
}

const OBJETIVOS_VALIDOS = [
  'Fuerza',
  'Hipertrofia',
  'Pérdida grasa',
  'Salud',
  'Cardio',
  'Rendimiento',
  'Movilidad',
]

const ESTADOS_VALIDOS: EstadoMovimiento[] = ['Adecuado', 'Ajuste', 'Limitación']

function limpiarCelda(value: ExcelJS.CellValue): string | null {
  if (value == null) return null
  if (typeof value === 'object' && 'richText' in (value as object)) {
    return (value as { richText: { text: string }[] }).richText.map((r) => r.text).join('').trim() || null
  }
  if (typeof value === 'object' && 'text' in (value as object)) {
    return String((value as { text: unknown }).text).trim() || null
  }
  const str = String(value).trim()
  return str === '' ? null : str
}

function numero(value: ExcelJS.CellValue): number | null {
  const str = limpiarCelda(value)
  if (str == null) return null
  const normalizado = str.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '')
  // Si el string original ya usaba punto decimal (sin coma), probamos ambas formas.
  const directo = Number(str.replace(',', '.'))
  if (!Number.isNaN(directo)) return directo
  const limpio = Number(normalizado)
  return Number.isNaN(limpio) ? null : limpio
}

function entero(value: ExcelJS.CellValue): number | null {
  const n = numero(value)
  return n == null ? null : Math.round(n)
}

function getSheet(workbook: ExcelJS.Workbook, nombre: string): ExcelJS.Worksheet | null {
  return workbook.worksheets.find((w) => w.name.trim().toLowerCase() === nombre.toLowerCase()) ?? null
}

function parseResumen(sheet: ExcelJS.Worksheet, errores: string[]): ResumenDatos {
  const campos = new Map<string, string | null>()

  sheet.eachRow((row) => {
    const campo = limpiarCelda(row.getCell(1).value)
    if (!campo) return
    const valor = limpiarCelda(row.getCell(2).value)
    campos.set(campo.trim().toLowerCase(), valor)
  })

  const get = (campo: string) => campos.get(campo.toLowerCase()) ?? null
  const getNum = (campo: string) => {
    const raw = get(campo)
    return raw == null ? null : numero(raw)
  }

  const sexoRaw = get('sexo')?.toUpperCase() ?? null
  const sexo = sexoRaw === 'M' || sexoRaw === 'F' ? (sexoRaw as 'M' | 'F') : null

  const objetivosChecksRaw = get('objetivosChecks') ?? ''
  const objetivosChecks = objetivosChecksRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  for (const obj of objetivosChecks) {
    if (!OBJETIVOS_VALIDOS.includes(obj)) {
      errores.push(`Hoja "Resumen": objetivo desconocido "${obj}".`)
    }
  }

  if (!get('etiqueta')) errores.push('Hoja "Resumen": falta el campo "etiqueta".')
  if (!get('nombre')) errores.push('Hoja "Resumen": falta el campo "nombre".')
  if (!get('fecha')) errores.push('Hoja "Resumen": falta el campo "fecha".')

  return {
    etiqueta: get('etiqueta'),
    nombre: get('nombre'),
    fecha: get('fecha'),
    coach: get('coach'),
    edad: getNum('edad'),
    sexo,
    objetivoTexto: get('objetivoTexto'),
    objetivosChecks,
    actividad: get('actividad'),
    screening: get('screening'),
    salud: get('salud'),
    medicamentos: get('medicamentos'),
    lesiones: get('lesiones'),
    dolor: get('dolor'),
    fcReposo: getNum('fcReposo'),
    presion: get('presion'),
    peso: getNum('peso'),
    talla: getNum('talla'),
    imc: getNum('imc'),
    grasa: getNum('grasa'),
    musculo: getNum('musculo'),
    otrosBio: get('otrosBio'),
    fcMax: getNum('fcMax'),
    rpeFinal: getNum('rpeFinal'),
    tiempoTotal: get('tiempoTotal'),
    recInmed: getNum('recInmed'),
    rec1: getNum('rec1'),
    rec2: getNum('rec2'),
    rpeRec1: getNum('rpeRec1'),
    motivoFin: get('motivoFin'),
  }
}

function parseMovimiento(sheet: ExcelJS.Worksheet, errores: string[]): MovimientoPatron[] {
  const filas: MovimientoPatron[] = []
  let primeraFila = true

  sheet.eachRow((row) => {
    const patron = limpiarCelda(row.getCell(1).value)
    if (!patron) return
    if (primeraFila && patron.toLowerCase() === 'patrón') {
      primeraFila = false
      return
    }
    primeraFila = false

    const estadoRaw = limpiarCelda(row.getCell(2).value)
    const estado = estadoRaw && (ESTADOS_VALIDOS as string[]).includes(estadoRaw)
      ? (estadoRaw as EstadoMovimiento)
      : null

    if (estadoRaw && !estado) {
      errores.push(`Hoja "Movimiento": estado desconocido "${estadoRaw}" en patrón ${patron}.`)
    }

    filas.push({
      patron,
      estado,
      observaciones: limpiarCelda(row.getCell(3).value),
    })
  })

  return filas
}

function parseFuerza(sheet: ExcelJS.Worksheet): FuerzaPatron[] {
  const filas: FuerzaPatron[] = []
  let primeraFila = true

  sheet.eachRow((row) => {
    const patron = limpiarCelda(row.getCell(1).value)
    if (!patron) return
    if (primeraFila && patron.toLowerCase() === 'patrón') {
      primeraFila = false
      return
    }
    primeraFila = false

    filas.push({
      patron,
      ejercicio: limpiarCelda(row.getCell(2).value),
      pesoKg: numero(row.getCell(3).value),
      repsOTiempo: limpiarCelda(row.getCell(4).value),
      rpe: numero(row.getCell(5).value),
      observaciones: limpiarCelda(row.getCell(6).value),
    })
  })

  return filas
}

function parseCardio(sheet: ExcelJS.Worksheet): CardioEtapa[] {
  const filas: CardioEtapa[] = []
  let primeraFila = true

  sheet.eachRow((row) => {
    const etapa = limpiarCelda(row.getCell(1).value)
    if (!etapa) return
    if (primeraFila && etapa.toLowerCase() === 'etapa') {
      primeraFila = false
      return
    }
    primeraFila = false

    filas.push({
      etapa,
      tiempo: limpiarCelda(row.getCell(2).value),
      velocidadKmH: numero(row.getCell(3).value),
      inclinacionPct: numero(row.getCell(4).value),
      fcBpm: entero(row.getCell(5).value),
      rpe: numero(row.getCell(6).value),
    })
  })

  return filas
}

export async function parseExcelEvaluacion(buffer: ArrayBuffer): Promise<ParseResult> {
  const errores: string[] = []
  const workbook = new ExcelJS.Workbook()

  try {
    await workbook.xlsx.load(buffer)
  } catch {
    return { datos: null, errores: ['El archivo no es un Excel (.xlsx) válido.'] }
  }

  const resumenSheet = getSheet(workbook, 'Resumen')
  const movimientoSheet = getSheet(workbook, 'Movimiento')
  const fuerzaSheet = getSheet(workbook, 'Fuerza')
  const cardioSheet = getSheet(workbook, 'Cardio')

  if (!resumenSheet) errores.push('Falta la hoja "Resumen".')
  if (!movimientoSheet) errores.push('Falta la hoja "Movimiento".')
  if (!fuerzaSheet) errores.push('Falta la hoja "Fuerza".')
  if (!cardioSheet) errores.push('Falta la hoja "Cardio".')

  if (!resumenSheet || !movimientoSheet || !fuerzaSheet || !cardioSheet) {
    return { datos: null, errores }
  }

  const resumen = parseResumen(resumenSheet, errores)
  const movimiento = parseMovimiento(movimientoSheet, errores)
  const fuerza = parseFuerza(fuerzaSheet)
  const cardio = parseCardio(cardioSheet)

  if (errores.length > 0) {
    return { datos: null, errores }
  }

  return {
    datos: { resumen, movimiento, fuerza, cardio },
    errores: [],
  }
}
