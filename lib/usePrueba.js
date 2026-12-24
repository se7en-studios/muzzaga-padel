"use client";

import { useSyncExternalStore } from "react";
import { PRUEBAS } from "./pruebas";

// Valores elegidos en el panel de pruebas (solo localhost). Sin panel, cada
// prueba vale su `def`.
const elegidas = {};
const oyentes = new Set();

export function valorPrueba(clave) {
  return elegidas[clave] ?? PRUEBAS[clave]?.def;
}

export function elegirPrueba(clave, valor) {
  const p = PRUEBAS[clave];
  if (!p || !(valor in p.ops)) return;
  elegidas[clave] = valor;
  document.documentElement.setAttribute(`data-p-${clave}`, valor);
  oyentes.forEach((f) => f());
}

function suscribir(f) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

/** La variante vigente de una prueba (ver lib/pruebas.js). */
export function usePrueba(clave) {
  return useSyncExternalStore(
    suscribir,
    () => valorPrueba(clave),
    () => PRUEBAS[clave]?.def,
  );
}
