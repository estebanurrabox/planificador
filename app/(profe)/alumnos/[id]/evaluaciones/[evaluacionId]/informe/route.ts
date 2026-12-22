import { NextRequest, NextResponse } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import { requireProfe } from '@/lib/auth/require-profe'
import { typed } from '@/lib/supabase/types-helper'
import type { Evaluacion, Profile } from '@/lib/types/database'
import { construirInforme } from '@/lib/evaluaciones/informe-data'
import { InformePdf } from '@/lib/evaluaciones/informe-pdf'
import { construirDocxInforme } from '@/lib/evaluaciones/informe-docx'

interface Props {
  params: Promise<{ id: string; evaluacionId: string }>
}

export async function GET(request: NextRequest, { params }: Props) {
  const { supabase, error } = await requireProfe()
  if (error) return new NextResponse(error, { status: error === 'No autenticado.' ? 401 : 403 })

  const { id: alumnoId, evaluacionId } = await params
  const formato = new URL(request.url).searchParams.get('formato') === 'docx' ? 'docx' : 'pdf'

  const { data: alumno } = typed<Pick<Profile, 'nombre' | 'apellido'>>(
    await supabase.from('profiles').select('nombre, apellido').eq('id', alumnoId).eq('role', 'alumno').single()
  )
  if (!alumno) return new NextResponse('Alumno no encontrado', { status: 404 })

  const { data: evaluacion } = typed<Evaluacion>(
    await supabase.from('evaluaciones').select('*').eq('id', evaluacionId).eq('alumno_id', alumnoId).single()
  )
  if (!evaluacion) return new NextResponse('Evaluación no encontrada', { status: 404 })

  if (!evaluacion.datos?.resumen?.nombre) {
    return new NextResponse('Primero importá el Excel de la evaluación.', { status: 400 })
  }

  const { data: anterior } = typed<Evaluacion>(
    await supabase
      .from('evaluaciones')
      .select('*')
      .eq('alumno_id', alumnoId)
      .lt('fecha', evaluacion.fecha)
      .order('fecha', { ascending: false })
      .limit(1)
      .single()
  )

  const informeData = construirInforme(evaluacion, alumno, anterior ? { etiqueta: anterior.etiqueta, datos: anterior.datos } : null)

  const safeName = informeData.nombreAlumno.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')

  if (formato === 'docx') {
    const buffer = await construirDocxInforme(informeData)
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="informe-${safeName}-${evaluacion.fecha}.docx"`,
      },
    })
  }

  const buffer = await renderToBuffer(InformePdf({ data: informeData }))
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="informe-${safeName}-${evaluacion.fecha}.pdf"`,
    },
  })
}
