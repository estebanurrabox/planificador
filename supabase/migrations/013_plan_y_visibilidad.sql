-- =============================================
-- PLAN MACRO (fases por semanas) y VISIBILIDAD por alumno.
-- Solo crea tablas nuevas; no modifica datos existentes.
-- =============================================

CREATE TABLE IF NOT EXISTS visibilidad_alumno (
  alumno_id           UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  ver_plan            BOOLEAN NOT NULL DEFAULT TRUE,
  ver_semanas_futuras BOOLEAN NOT NULL DEFAULT TRUE,
  ver_pesos           BOOLEAN NOT NULL DEFAULT TRUE,
  ver_rpe             BOOLEAN NOT NULL DEFAULT TRUE,
  ver_notas           BOOLEAN NOT NULL DEFAULT TRUE,
  ver_progreso        BOOLEAN NOT NULL DEFAULT TRUE,
  ver_evaluaciones    BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fases_plan (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alumno_id    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  nombre       TEXT NOT NULL,
  tipo         TEXT NOT NULL CHECK (tipo IN ('base', 'desarrollo', 'intensificacion', 'pico', 'descarga', 'otro')),
  fecha_inicio DATE NOT NULL,
  semanas      SMALLINT NOT NULL CHECK (semanas BETWEEN 1 AND 52),
  objetivo     TEXT,
  volumen      SMALLINT NOT NULL DEFAULT 3 CHECK (volumen BETWEEN 1 AND 5),
  intensidad   SMALLINT NOT NULL DEFAULT 3 CHECK (intensidad BETWEEN 1 AND 5),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fases_plan_alumno ON fases_plan(alumno_id, fecha_inicio);

ALTER TABLE visibilidad_alumno ENABLE ROW LEVEL SECURITY;
ALTER TABLE fases_plan ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profe_gestiona_visibilidad" ON visibilidad_alumno
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'profe')
  );
CREATE POLICY "alumno_lee_su_visibilidad" ON visibilidad_alumno
  FOR SELECT USING (alumno_id = auth.uid());

CREATE POLICY "profe_gestiona_fases" ON fases_plan
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'profe')
  );
-- El alumno lee su plan solo si el profe no lo ocultó.
CREATE POLICY "alumno_lee_sus_fases" ON fases_plan
  FOR SELECT USING (
    alumno_id = auth.uid()
    AND NOT EXISTS (
      SELECT 1 FROM visibilidad_alumno v
      WHERE v.alumno_id = auth.uid() AND v.ver_plan = FALSE
    )
  );
