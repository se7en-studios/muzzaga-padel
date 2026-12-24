import { todayInClub } from "./booking.js";

/**
 * MODO NAVIDEÑO · el único lugar donde se prende, se apaga y se le pone fecha.
 *
 * - NAVIDAD_ACTIVA en false lo apaga ya mismo en todo el sitio.
 * - NAVIDAD_HASTA lo apaga solo ese día (la home se regenera cada 5 min).
 *
 * De acá cuelgan la decoración de la landing (components/Navidad.jsx) y las
 * mascotas disfrazadas (components/Mascota.jsx). Las mejoras de reservas y
 * torneos NO dependen de esto.
 */
export const NAVIDAD_ACTIVA = true;
export const NAVIDAD_HASTA = "2027-01-06";

export function esNavidad(hoy = todayInClub()) {
  return NAVIDAD_ACTIVA && hoy < NAVIDAD_HASTA;
}

/**
 * Muzzaguito disfrazado: pose → archivo navideño (medidas reales del archivo).
 * Una pose que no está acá muestra la mascota de siempre, sin nada encima.
 * Para cambiar o retirar un disfraz se toca solo su renglón.
 *
 * Los archivos viven en public/img/navidad/mascotas/, con el nombre
 * muzzaguito-<pose>-grinch.webp o muzzaguito-<pose>-navidad.webp.
 *
 * Decisión del 24/12/2026: como máximo DOS Grinch (el de la paleta y el del
 * mate). Las demás poses van con el Muzzaguito normal en versión navideña
 * (gorro integrado, sin gorra debajo): hasta que existan esos archivos se
 * ve la mascota de siempre. Al sumar uno se agrega su renglón acá, con el
 * ancho y el alto reales.
 */
export const MASCOTAS_NAVIDAD = {
  // Grinch protagonista: sección de cámaras (y donde se use esta pose).
  "guino-paleta-pulgar": {
    src: "/img/navidad/mascotas/muzzaguito-guino-paleta-pulgar-grinch.webp",
    width: 636,
    height: 720,
  },
  // Grinch con mate.
  "descanso-mate": {
    src: "/img/navidad/mascotas/muzzaguito-descanso-mate-grinch.webp",
    width: 720,
    height: 711,
  },
};

/** El archivo navideño de una pose, o null si no hay (o si no es Navidad). */
export function mascotaNavidad(pose, hoy) {
  return esNavidad(hoy) ? MASCOTAS_NAVIDAD[pose] || null : null;
}
