const ExcelJS = require('exceljs')
const path = require('path')

async function main() {
  const wb = new ExcelJS.Workbook()

  const resumen = wb.addWorksheet('Resumen')
  const filas = [
    ['etiqueta', 'Evaluación inicial'],
    ['nombre', 'esteban urra'],
    ['fecha', '2026-12-22'],
    ['coach', 'Esteban'],
    ['edad', '30'],
    ['sexo', 'M'],
    ['objetivoTexto', 'Bajar grasa y mejorar fuerza'],
    ['objetivosChecks', 'Hipertrofia, Pérdida grasa, Cardio'],
    ['actividad', 'Moderada'],
    ['screening', 'Sin hallazgos relevantes'],
    ['salud', 'Buena'],
    ['medicamentos', ''],
    ['lesiones', ''],
    ['dolor', ''],
    ['fcReposo', '68'],
    ['presion', '118/76'],
    ['peso', '75'],
    ['talla', '165'],
    ['imc', ''],
    ['grasa', '22,5'],
    ['musculo', '38'],
    ['otrosBio', ''],
    ['fcMax', ''],
    ['rpeFinal', '8'],
    ['tiempoTotal', '18:30'],
    ['recInmed', ''],
    ['rec1', '142'],
    ['rec2', ''],
    ['rpeRec1', '4'],
    ['motivoFin', 'Protocolo completo'],
  ]
  resumen.addRow(['CAMPO', 'VALOR'])
  filas.forEach((f) => resumen.addRow(f))

  const movimiento = wb.addWorksheet('Movimiento')
  movimiento.addRow(['Patrón', 'Estado', 'Observaciones'])
  movimiento.addRow(['Squat', 'Adecuado', ''])
  movimiento.addRow(['Hinge', 'Ajuste', 'Pierde neutralidad lumbar'])
  movimiento.addRow(['Push', 'Adecuado', ''])
  movimiento.addRow(['Pull', 'Limitación', 'Falta movilidad escapular'])
  movimiento.addRow(['Unilateral', 'Ajuste', ''])
  movimiento.addRow(['Core/estabilidad', 'Adecuado', ''])

  const fuerza = wb.addWorksheet('Fuerza')
  fuerza.addRow(['Patrón', 'Ejercicio / Test', 'Peso (kg)', 'Reps / Tiempo', 'RPE (0-10)', 'Movilidad / Obs.'])
  fuerza.addRow(['Push', 'Press banca', '60', '5', '8', ''])
  fuerza.addRow(['Pull', 'Remo', '55', '8', '7', ''])
  fuerza.addRow(['Squat', 'Sentadilla', '80', '5', '8,5', ''])
  fuerza.addRow(['Cadera', 'Peso muerto rumano', '70', '8', '7', ''])
  fuerza.addRow(['Unipodal', 'Zancada', '20', '10', '6', ''])
  fuerza.addRow(['Core', 'Plancha', '', '45s', '6', ''])

  const cardio = wb.addWorksheet('Cardio')
  cardio.addRow(['Etapa', 'Tiempo', 'Velocidad (km/h)', 'Inclinación (%)', 'FC (bpm)', 'RPE (0-10)'])
  cardio.addRow(['1', '3:00', '4', '0', '98', '2'])
  cardio.addRow(['2', '3:00', '5', '0', '112', '3'])
  cardio.addRow(['3', '3:00', '6', '2', '128', '5'])
  cardio.addRow(['4', '3:00', '7', '2', '142', '6'])
  cardio.addRow(['5', '3:00', '8', '4', '158', '8'])
  cardio.addRow(['6', '3:00', '8,5', '4', '167', '9'])

  const outPath = path.join(__dirname, 'sample-evaluacion.xlsx')
  await wb.xlsx.writeFile(outPath)
  console.log('Written to', outPath)
}

main().catch((e) => { console.error(e); process.exit(1) })
