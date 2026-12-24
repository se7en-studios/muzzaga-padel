"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Tipeo } from "./BeelupTutorial";
import { useVista } from "../lib/useVista";

// PRUEBA "demo" (lib/pruebas.js) · el buscador de Beelup para probar.
//
// Copia el orden real de Beelup (club → cancha → fecha → horario) y los
// textos de sus campos, con los datos de Muzzaga. Es una DEMOSTRACIÓN: no
// consulta a Beelup, no carga videos y no promete que exista un partido. El
// video se busca en beelup.com con el botón "Ver mi partido" de abajo.

// Así figuran en Beelup el club y sus canchas.
export const BEELUP_CLUB = "MUZZAGA PADEL";
export const BEELUP_CANCHAS = ["EL TANO", "LA VASCA"];
/**
 * En Beelup el horario se elige como un RANGO ("0:00 a 1:40", "0:15 a
 * 1:55"…: ventanas de 1 h 40 que arrancan cada 15 minutos, sin cero a la
 * izquierda), no como una hora suelta. Acá van unos pocos rangos con ese
 * formato, de ejemplo: no salen de Beelup ni dicen que haya un video.
 */
export function rangoBeelup(minutos) {
  const hm = (m) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, "0")}`;
  return `${hm(minutos)} a ${hm(minutos + 100)}`;
}
// De 19:00 a 20:45, cada 15 minutos.
export const HORARIOS_EJEMPLO = Array.from({ length: 8 }, (_, i) => rangoBeelup(19 * 60 + i * 15));

const DIAS = ["DOMINGO", "LUNES", "MARTES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO"];

/** HOY, AYER y los días anteriores con nombre y número, como los lista Beelup. */
function fechasRecientes() {
  const out = ["HOY", "AYER"];
  const d = new Date();
  d.setDate(d.getDate() - 1);
  for (let i = 0; i < 4; i += 1) {
    d.setDate(d.getDate() - 1);
    out.push(`${DIAS[d.getDay()]} ${d.getDate()}`);
  }
  return out;
}

function Campo({ n, label, vacio, value, onChange, opciones, disabled, grupo }) {
  const lista = opciones.map((o) => (
    <option key={o} value={o}>
      {o}
    </option>
  ));
  return (
    <label
      className={`bd-campo${grupo ? " bd-rango" : ""}${value ? " is-lleno" : ""}${disabled ? " is-espera" : ""}`}
    >
      <span className="bd-lab">
        {n} · {label}
      </span>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        <option value="">{vacio}</option>
        {grupo ? <optgroup label={grupo}>{lista}</optgroup> : lista}
      </select>
    </label>
  );
}

export default function BeelupDemo({ onCompleto }) {
  const id = useId();
  const ref = useRef(null);
  useVista(ref, 0.5);
  const [cancha, setCancha] = useState("");
  const [fecha, setFecha] = useState("");
  const [horario, setHorario] = useState("");
  // Los días con número dependen de la fecha del navegador: se completan al
  // montar (el HTML del servidor trae solo HOY y AYER).
  const [fechas, setFechas] = useState(["HOY", "AYER"]);
  useEffect(() => setFechas(fechasRecientes()), []);

  const completo = Boolean(cancha && fecha && horario);
  useEffect(() => {
    onCompleto?.(completo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completo]);

  const paso = !cancha ? 2 : !fecha ? 3 : !horario ? 4 : 5;

  return (
    <div className="bd" ref={ref} role="group" aria-labelledby={id}>
      <p className="bd-rotulo" id={id}>
        <span className="bd-chip">Demostración</span>
        <span>
          Probá cómo se busca en Beelup con <b>Muzzaga Pádel</b>. Acá no se
          carga ningún video.
        </span>
      </p>

      <div className="bd-campos">
        <div className="bd-campo bd-club is-lleno">
          <span className="bd-lab">1 · Club</span>
          <span className="bd-fijo">
            <Tipeo texto={BEELUP_CLUB} />
            <i aria-hidden="true">×</i>
          </span>
        </div>
        <Campo
          n={2}
          label="Cancha"
          vacio="Elegí la cancha"
          value={cancha}
          onChange={setCancha}
          opciones={BEELUP_CANCHAS}
        />
        <Campo
          n={3}
          label="Fecha"
          vacio="Elegí la fecha"
          value={fecha}
          onChange={setFecha}
          opciones={fechas}
          disabled={!cancha}
        />
        <Campo
          n={4}
          label="Horario"
          vacio="Elegí el horario"
          value={horario}
          onChange={setHorario}
          opciones={HORARIOS_EJEMPLO}
          grupo="Rangos de ejemplo"
          disabled={!fecha}
        />
      </div>

      <p className={`bd-estado${completo ? " is-listo" : ""}`} role="status" aria-live="polite">
        {paso === 2 && "El club ya está elegido. Ahora elegí la cancha donde jugaste."}
        {paso === 3 && "Ahora la fecha: hoy, ayer o el día de tu partido."}
        {paso === 4 &&
          "Y el horario: Beelup lo muestra en rangos (por ejemplo “20:00 a 21:40”). Elegí el que incluya tu turno; estos son de ejemplo."}
        {paso === 5 && (
          <>
            <b>
              {BEELUP_CLUB} · {cancha} · {fecha} · {horario}
            </b>
            . Con eso, en Beelup tocás “Ver video”. Esto es solo la práctica:
            buscá tu partido de verdad con el botón de abajo.
          </>
        )}
      </p>
    </div>
  );
}
