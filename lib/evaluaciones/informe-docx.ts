import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  HeadingLevel,
  BorderStyle,
  Table,
  TableRow,
  TableCell,
  WidthType,
  Footer,
  PageNumber,
} from 'docx'
import type { InformeData } from '@/lib/evaluaciones/informe-data'
import type { Semaforo } from '@/lib/evaluaciones/calculos'

const COLOR_HEX: Record<Semaforo, string> = {
  verde: '059669',
  ambar: 'D97706',
  rojo: 'DC2626',
  neutro: '64748B',
}

function celda(texto: string, opts: { bold?: boolean; color?: string } = {}) {
  return new TableCell({
    width: { size: 33, type: WidthType.PERCENTAGE },
    children: [new Paragraph({ children: [new TextRun({ text: texto, size: 20, font: 'Arial', bold: opts.bold, color: opts.color })] })],
  })
}

function filaTabla(valores: { texto: string; bold?: boolean; color?: string }[]) {
  return new TableRow({ children: valores.map((v) => celda(v.texto, v)) })
}

function titulo(texto: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    children: [new TextRun({ text: texto, bold: true, size: 26, font: 'Arial', color: '1C1A17' })],
    spacing: { before: 300, after: 120 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'B9805B', space: 4 } },
  })
}

function parrafo(texto: string, opts: { italics?: boolean; color?: string } = {}) {
  return new Paragraph({
    children: [new TextRun({ text: texto, size: 20, font: 'Arial', italics: opts.italics, color: opts.color })],
    spacing: { after: 100 },
  })
}

export async function construirDocxInforme(data: InformeData): Promise<Buffer> {
  const children: (Paragraph | Table)[] = []

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: 'A4 PERFORMANCE · INFORME DE EVALUACIÓN', bold: true, size: 32, font: 'Arial', color: '1C1A17' })],
      spacing: { after: 60 },
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: data.fechaEvaluacionFormateada, size: 22, font: 'Arial', color: 'B9805B' })],
      spacing: { after: 300 },
    })
  )

  children.push(titulo('Datos de la evaluación'))
  children.push(parrafo(`Alumno: ${data.nombreAlumno}`))
  children.push(parrafo(`Edad / Sexo: ${data.edadSexo}`))
  children.push(parrafo(`Coach: ${data.coach}`))
  children.push(parrafo(`Objetivos: ${data.objetivos}`))
  children.push(parrafo(`Screening: ${data.screening}`))

  children.push(titulo('Composición corporal y signos vitales'))
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: data.mediciones.map((m) => filaTabla([
      { texto: m.label },
      { texto: m.valor },
      { texto: m.clasif?.label ?? '', color: m.clasif ? COLOR_HEX[m.clasif.color] : undefined, bold: true },
    ])),
  }))
  if (data.noRegistrado.length > 0) {
    children.push(parrafo(`No registrado: ${data.noRegistrado.join(', ')}.`, { italics: true, color: '64748B' }))
  }

  children.push(titulo('Calidad de movimiento'))
  if (data.movimiento.length === 0) {
    children.push(parrafo('Sin datos.'))
  } else {
    children.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: data.movimiento.map((m) => filaTabla([
        { texto: m.patron },
        { texto: m.estado, color: m.estado === 'Adecuado' ? COLOR_HEX.verde : m.estado === 'Ajuste' ? COLOR_HEX.ambar : m.estado === 'Limitación' ? COLOR_HEX.rojo : COLOR_HEX.neutro, bold: true },
        { texto: m.observaciones },
      ])),
    }))
  }

  children.push(titulo('Fuerza'))
  if (data.fuerza.length === 0) {
    children.push(parrafo('Sin datos.'))
  } else {
    children.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: data.fuerza.map((f) => filaTabla([
        { texto: f.patron },
        { texto: `${f.ejercicio} · ${f.pesoKg} · ${f.repsOTiempo}` },
        { texto: `RPE ${f.rpe}` },
      ])),
    }))
  }

  children.push(titulo('Capacidad cardiovascular'))
  if (data.cardioEtapas.length === 0) {
    children.push(parrafo('Sin datos.'))
  } else {
    children.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: data.cardioEtapas.map((c) => filaTabla([
        { texto: c.etapa },
        { texto: `${c.velocidad} · ${c.inclinacion}` },
        { texto: `${c.fc} · RPE ${c.rpe}` },
      ])),
    }))
  }
  children.push(parrafo(data.cardioResumen))
  if (data.zonas.length > 0) {
    children.push(parrafo(
      `Zonas FC: ${data.zonas.map((z) => `${z.zona} ${z.desde}-${z.hasta}${z.destacada ? ' (destacada)' : ''}`).join(' · ')}`
    ))
  }
  data.inconsistencias.forEach((a) => children.push(parrafo(`⚠ ${a}`, { color: 'D97706' })))

  if (data.comparacion.length > 0) {
    children.push(titulo(`Tu progreso vs ${data.comparacionEtiquetaAnterior}`))
    children.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: data.comparacion.map((f) => filaTabla([
        { texto: f.metrica },
        { texto: `${f.antes} → ${f.ahora}` },
        { texto: f.cambio, color: COLOR_HEX[f.color], bold: true },
      ])),
    }))
    data.comparacion.filter((f) => f.nota).forEach((f) => children.push(parrafo(f.nota!, { italics: true })))
  }

  children.push(titulo('Tus 3 prioridades'))
  data.prioridades.forEach((p, i) => children.push(parrafo(`${i + 1}. ${p}`)))

  children.push(titulo('Hoja de ruta · 12 semanas'))
  children.push(parrafo(`Base (1-4): ${data.hojaDeRuta.base}`))
  children.push(parrafo(`Desarrollo (5-8): ${data.hojaDeRuta.desarrollo}`))
  children.push(parrafo(`Consolidación (9-12): ${data.hojaDeRuta.consolidacion}`))
  children.push(parrafo(`Cardio: ${data.hojaDeRuta.cardio}`))

  children.push(titulo('Mensaje del coach'))
  children.push(parrafo(data.mensajeCoach))

  children.push(titulo('Próxima reevaluación'))
  children.push(parrafo(`Fecha sugerida: ${data.proximaReevaluacion}`))
  children.push(parrafo(
    'Los rangos y clasificaciones de este informe son referenciales y no reemplazan una evaluación médica.',
    { italics: true, color: '64748B' }
  ))

  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
        },
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({ text: 'Página ', size: 16, font: 'Arial', color: '94a3b8' }),
                new TextRun({ children: [PageNumber.CURRENT], size: 16, font: 'Arial', color: '94a3b8' }),
                new TextRun({ text: ' / ', size: 16, font: 'Arial', color: '94a3b8' }),
                new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, font: 'Arial', color: '94a3b8' }),
              ],
            }),
          ],
        }),
      },
      children,
    }],
  })

  return Packer.toBuffer(doc)
}
