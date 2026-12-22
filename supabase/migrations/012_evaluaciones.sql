-- =============================================
-- EVALUACIONES FÍSICAS (A4 Performance Assessment)
-- Evaluaciones de cada alumno + archivos asociados
-- (Excel importado, informe PDF/Word, planificación)
-- =============================================

CREATE TABLE IF NOT EXISTS evaluaciones (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alumno_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  etiqueta    TEXT NOT NULL,
  fecha       DATE NOT NULL,
  coach       TEXT,
  datos       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_evaluaciones_alumno
  ON evaluaciones(alumno_id, fecha DESC);

CREATE TABLE IF NOT EXISTS evaluacion_archivos (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluacion_id  UUID NOT NULL REFERENCES evaluaciones(id) ON DELETE CASCADE,
  tipo           TEXT NOT NULL CHECK (tipo IN ('excel', 'informe', 'planificacion')),
  path           TEXT NOT NULL,
  nombre         TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_evaluacion_archivos_evaluacion
  ON evaluacion_archivos(evaluacion_id);

ALTER TABLE evaluaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluacion_archivos ENABLE ROW LEVEL SECURITY;

-- El profe ve y modifica todas las evaluaciones.
CREATE POLICY "profe_lee_evaluaciones" ON evaluaciones
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'profe')
  );
CREATE POLICY "profe_modifica_evaluaciones" ON evaluaciones
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'profe')
  );

-- El alumno solo lee sus propias evaluaciones.
CREATE POLICY "alumno_lee_sus_evaluaciones" ON evaluaciones
  FOR SELECT USING (alumno_id = auth.uid());

-- Archivos: mismas reglas, resueltas vía join a evaluaciones.
CREATE POLICY "profe_lee_archivos" ON evaluacion_archivos
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'profe')
  );
CREATE POLICY "profe_modifica_archivos" ON evaluacion_archivos
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'profe')
  );
CREATE POLICY "alumno_lee_sus_archivos" ON evaluacion_archivos
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM evaluaciones e
      WHERE e.id = evaluacion_archivos.evaluacion_id
        AND e.alumno_id = auth.uid()
    )
  );

DROP TRIGGER IF EXISTS trg_evaluaciones_updated_at ON evaluaciones;
CREATE TRIGGER trg_evaluaciones_updated_at
  BEFORE UPDATE ON evaluaciones
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- =============================================
-- STORAGE: bucket privado para los archivos de evaluaciones.
-- Convención de ruta: {alumno_id}/{evaluacion_id}/{tipo}-{nombre_archivo}
-- =============================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('evaluaciones', 'evaluaciones', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "profe_lee_storage_evaluaciones" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'evaluaciones'
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'profe')
  );
CREATE POLICY "profe_sube_storage_evaluaciones" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'evaluaciones'
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'profe')
  );
CREATE POLICY "profe_actualiza_storage_evaluaciones" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'evaluaciones'
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'profe')
  );
CREATE POLICY "profe_elimina_storage_evaluaciones" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'evaluaciones'
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'profe')
  );

-- El alumno solo puede leer los archivos dentro de su propia carpeta ({alumno_id}/...).
CREATE POLICY "alumno_lee_storage_evaluaciones" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'evaluaciones'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
