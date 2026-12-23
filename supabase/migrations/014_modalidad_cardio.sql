-- La app ofrece ejercicios de cardio, pero la restricción de "modalidad" no admitía 'cardio'
-- y guardarlos fallaba. Solo amplía los valores permitidos: no cambia ni borra datos.
ALTER TABLE rutina_ejercicios DROP CONSTRAINT IF EXISTS rutina_ejercicios_modalidad_check;
ALTER TABLE rutina_ejercicios ADD CONSTRAINT rutina_ejercicios_modalidad_check
  CHECK (modalidad IN ('normal','biserie','superserie','triserie','drop_set','rest_pause','piramidal','isometrica','tempo','cardio'));

ALTER TABLE bloque_ejercicios DROP CONSTRAINT IF EXISTS bloque_ejercicios_modalidad_check;
ALTER TABLE bloque_ejercicios ADD CONSTRAINT bloque_ejercicios_modalidad_check
  CHECK (modalidad IN ('normal','biserie','superserie','triserie','drop_set','rest_pause','piramidal','isometrica','tempo','cardio'));
