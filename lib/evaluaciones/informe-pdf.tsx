import { Document, Page, View, Text, StyleSheet, Svg, Polyline, Line, Circle } from '@react-pdf/renderer'
import type { InformeData } from '@/lib/evaluaciones/informe-data'
import type { Semaforo } from '@/lib/evaluaciones/calculos'

const COLORES = {
  negro: '#1C1A17',
  cobre: '#B9805B',
  arena: '#F4F0EA',
  verde: '#059669',
  ambar: '#D97706',
  rojo: '#DC2626',
  gris: '#64748B',
}

function colorSemaforo(c: Semaforo): string {
  if (c === 'verde') return COLORES.verde
  if (c === 'ambar') return COLORES.ambar
  if (c === 'rojo') return COLORES.rojo
  return COLORES.gris
}

const s = StyleSheet.create({
  page: { padding: 36, fontSize: 10, fontFamily: 'Helvetica', color: COLORES.negro },
  header: { backgroundColor: COLORES.negro, padding: 16, borderRadius: 6, marginBottom: 16 },
  headerTitle: { color: COLORES.arena, fontSize: 16, fontWeight: 700 },
  headerSub: { color: COLORES.cobre, fontSize: 10, marginTop: 2 },
  section: { marginBottom: 14 },
  sectionTitle: { fontSize: 12, fontWeight: 700, marginBottom: 6, color: COLORES.negro, borderBottomWidth: 1, borderBottomColor: COLORES.cobre, paddingBottom: 3 },
  row: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#E5E1DA', paddingVertical: 4 },
  cell: { flex: 1 },
  label: { color: COLORES.gris, fontSize: 9 },
  value: { fontSize: 10 },
  grid3: { flexDirection: 'row', flexWrap: 'wrap' },
  gridItem: { width: '33%', marginBottom: 8, paddingRight: 8 },
  badge: { fontSize: 9, fontWeight: 700 },
  small: { fontSize: 9, color: COLORES.gris },
  bullet: { flexDirection: 'row', marginBottom: 4 },
  bulletDot: { width: 10, fontSize: 10 },
  bulletText: { flex: 1, fontSize: 10, lineHeight: 1.4 },
  footer: { position: 'absolute', bottom: 20, left: 36, right: 36, fontSize: 8, color: COLORES.gris, textAlign: 'center' },
})

function Grid({ items }: { items: { label: string; value: string }[] }) {
  return (
    <View style={s.grid3}>
      {items.map((it, i) => (
        <View key={i} style={s.gridItem}>
          <Text style={s.label}>{it.label}</Text>
          <Text style={s.value}>{it.value}</Text>
        </View>
      ))}
    </View>
  )
}

function CardioChart({ etapas }: { etapas: InformeData['cardioEtapas'] }) {
  const valores = etapas.map((e) => (e.fc !== '—' ? Number(e.fc.replace(/[^\d.]/g, '')) : null))
  const validos = valores.filter((v): v is number => v != null)
  if (validos.length < 2) return null

  const w = 480
  const h = 110
  const max = Math.max(...validos) + 10
  const min = Math.min(...validos) - 10
  const stepX = w / (valores.length - 1)

  const puntos = valores
    .map((v, i) => (v == null ? null : `${i * stepX},${h - ((v - min) / (max - min)) * h}`))
    .filter((p): p is string => p != null)
    .join(' ')

  return (
    <Svg width={w} height={h + 16} style={{ marginBottom: 8 }}>
      <Line x1={0} y1={h} x2={w} y2={h} stroke="#E5E1DA" strokeWidth={1} />
      <Polyline points={puntos} fill="none" stroke={COLORES.cobre} strokeWidth={2} />
      {valores.map((v, i) =>
        v == null ? null : (
          <Circle key={i} cx={i * stepX} cy={h - ((v - min) / (max - min)) * h} r={2.5} fill={COLORES.negro} />
        )
      )}
    </Svg>
  )
}

export function InformePdf({ data }: { data: InformeData }) {
  return (
    <Document>
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <Text style={s.headerTitle}>A4 PERFORMANCE · INFORME DE EVALUACIÓN</Text>
          <Text style={s.headerSub}>{data.fechaEvaluacionFormateada}</Text>
        </View>

        {/* 1. Encabezado / datos */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Datos de la evaluación</Text>
          <Grid items={[
            { label: 'Alumno', value: data.nombreAlumno },
            { label: 'Edad / Sexo', value: data.edadSexo },
            { label: 'Coach', value: data.coach },
            { label: 'Objetivos', value: data.objetivos },
            { label: 'Screening', value: data.screening },
          ]} />
        </View>

        {/* 2. Composición corporal y signos vitales */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Composición corporal y signos vitales</Text>
          {data.mediciones.map((m, i) => (
            <View key={i} style={s.row}>
              <Text style={s.cell}>{m.label}</Text>
              <Text style={s.cell}>{m.valor}</Text>
              <Text style={[s.cell, s.badge, m.clasif ? { color: colorSemaforo(m.clasif.color) } : {}]}>
                {m.clasif?.label ?? ''}
              </Text>
            </View>
          ))}
          {data.noRegistrado.length > 0 && (
            <Text style={[s.small, { marginTop: 4 }]}>No registrado: {data.noRegistrado.join(', ')}.</Text>
          )}
        </View>

        {/* 3. Movimiento */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Calidad de movimiento</Text>
          {data.movimiento.length === 0 ? <Text style={s.small}>Sin datos.</Text> : data.movimiento.map((m, i) => (
            <View key={i} style={s.row}>
              <Text style={s.cell}>{m.patron}</Text>
              <Text style={[s.cell, s.badge, { color: colorSemaforo(m.estado === 'Adecuado' ? 'verde' : m.estado === 'Ajuste' ? 'ambar' : m.estado === 'Limitación' ? 'rojo' : 'neutro') }]}>
                {m.estado}
              </Text>
              <Text style={[s.cell, s.small]}>{m.observaciones}</Text>
            </View>
          ))}
        </View>

        {/* 4. Fuerza */}
        <View style={s.section} wrap={false}>
          <Text style={s.sectionTitle}>Fuerza</Text>
          {data.fuerza.length === 0 ? <Text style={s.small}>Sin datos.</Text> : data.fuerza.map((f, i) => (
            <View key={i} style={s.row}>
              <Text style={s.cell}>{f.patron}</Text>
              <Text style={s.cell}>{f.ejercicio}</Text>
              <Text style={s.cell}>{f.pesoKg} · {f.repsOTiempo}</Text>
              <Text style={s.cell}>RPE {f.rpe}</Text>
            </View>
          ))}
        </View>
      </Page>

      <Page size="A4" style={s.page}>
        {/* 5. Cardio */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Capacidad cardiovascular</Text>
          <CardioChart etapas={data.cardioEtapas} />
          {data.cardioEtapas.map((c, i) => (
            <View key={i} style={s.row}>
              <Text style={s.cell}>{c.etapa}</Text>
              <Text style={s.cell}>{c.tiempo}</Text>
              <Text style={s.cell}>{c.velocidad}</Text>
              <Text style={s.cell}>{c.fc}</Text>
              <Text style={s.cell}>RPE {c.rpe}</Text>
            </View>
          ))}
          <Text style={[s.small, { marginTop: 6 }]}>{data.cardioResumen}</Text>
          {data.zonas.length > 0 && (
            <View style={[s.grid3, { marginTop: 8 }]}>
              {data.zonas.map((z) => (
                <View key={z.zona} style={[s.gridItem, { width: '20%' }]}>
                  <Text style={[s.label, z.destacada ? { color: COLORES.cobre, fontWeight: 700 } : {}]}>{z.zona}</Text>
                  <Text style={s.value}>{z.desde}-{z.hasta}</Text>
                </View>
              ))}
            </View>
          )}
          {data.inconsistencias.map((a, i) => (
            <Text key={i} style={[s.small, { color: COLORES.ambar, marginTop: 4 }]}>⚠ {a}</Text>
          ))}
        </View>

        {/* 6. Progreso */}
        {data.comparacion.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Tu progreso vs {data.comparacionEtiquetaAnterior}</Text>
            {data.comparacion.map((f, i) => (
              <View key={i} style={s.row}>
                <Text style={s.cell}>{f.metrica}</Text>
                <Text style={s.cell}>{f.antes}</Text>
                <Text style={s.cell}>{f.ahora}</Text>
                <Text style={[s.cell, s.badge, { color: colorSemaforo(f.color) }]}>{f.cambio}</Text>
              </View>
            ))}
            {data.comparacion.filter((f) => f.nota).map((f, i) => (
              <Text key={i} style={s.small}>{f.nota}</Text>
            ))}
          </View>
        )}

        {/* 7. Prioridades */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Tus 3 prioridades</Text>
          {data.prioridades.map((p, i) => (
            <View key={i} style={s.bullet}>
              <Text style={s.bulletDot}>{i + 1}.</Text>
              <Text style={s.bulletText}>{p}</Text>
            </View>
          ))}
        </View>

        {/* 8. Hoja de ruta */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Hoja de ruta · 12 semanas</Text>
          <Text style={[s.value, { marginBottom: 4 }]}><Text style={{ fontWeight: 700 }}>Base (1-4): </Text>{data.hojaDeRuta.base}</Text>
          <Text style={[s.value, { marginBottom: 4 }]}><Text style={{ fontWeight: 700 }}>Desarrollo (5-8): </Text>{data.hojaDeRuta.desarrollo}</Text>
          <Text style={[s.value, { marginBottom: 4 }]}><Text style={{ fontWeight: 700 }}>Consolidación (9-12): </Text>{data.hojaDeRuta.consolidacion}</Text>
          <Text style={s.value}><Text style={{ fontWeight: 700 }}>Cardio: </Text>{data.hojaDeRuta.cardio}</Text>
        </View>

        {/* 9. Mensaje del coach */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Mensaje del coach</Text>
          <Text style={s.value}>{data.mensajeCoach}</Text>
        </View>

        {/* 10. Próxima reevaluación */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Próxima reevaluación</Text>
          <Text style={s.value}>Fecha sugerida: {data.proximaReevaluacion}</Text>
          <Text style={[s.small, { marginTop: 4 }]}>
            Los rangos y clasificaciones de este informe son referenciales y no reemplazan una evaluación médica.
          </Text>
        </View>

        <Text style={s.footer} fixed render={({ pageNumber, totalPages }) => `Página ${pageNumber} / ${totalPages}`} />
      </Page>
    </Document>
  )
}
