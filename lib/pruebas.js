/**
 * PRUEBAS DE DISEÑO · variantes para comparar antes de decidir.
 *
 * Cada prueba tiene su valor por defecto (`def`): eso es lo que se ve. El
 * valor "actual" es siempre el diseño anterior, que no se borró. Para dejar
 * una opción fija se cambia su `def` acá; para retirar una prueba se borra
 * su renglón y el bloque de CSS que lleva su nombre.
 *
 * El valor viaja como atributo en <html> (data-p-<clave>): el CSS de cada
 * variante cuelga de ahí. En localhost, el panel "Pruebas" (abajo a la
 * izquierda, components/PruebasPanel.jsx) las cambia en vivo; en producción
 * el panel no existe y vale solo `def`.
 */
export const PRUEBAS = {
  cancha: {
    titulo: "Turnos · canchas de fondo",
    def: "dos",
    ops: { actual: "Actual (una, a la derecha)", dos: "Otra hacia la izquierda" },
  },
  copa: {
    titulo: "Portada · copita de «Cuadro de honor»",
    def: "propia",
    ops: { actual: "Actual (emoji)", trofeo: "Trofeo 3D del sitio", propia: "Copita propia (dibujada)" },
  },
  honor: {
    titulo: "Portada · pies del cuadro de honor",
    def: "placa",
    ops: { actual: "Actual", placa: "Placa de madera" },
  },
  cintas: {
    titulo: "Cintas detrás de las medallas",
    def: "a",
    ops: { no: "Sin cintas", a: "Variante A", b: "Variante B (tela)" },
  },
  beelup: {
    titulo: "Beelup · entrada de Muzzaguito",
    def: "cae",
    ops: { actual: "Actual (arriba, suelto)", cae: "Cae y se apoya", trineo: "Llega en trineo" },
  },
  pizarra: {
    titulo: "Cantina · pizarra",
    def: "bar",
    ops: { actual: "Actual", bar: "Pizarra de bar" },
  },
  demo: {
    titulo: "Beelup · ejemplo y tutorial",
    def: "fiel",
    ops: { actual: "Actual", fiel: "Fiel a Beelup (para probar)" },
  },
};

/** Atributos data-p-* con los valores por defecto, para el <html>. */
export function atributosPruebas() {
  return Object.fromEntries(
    Object.entries(PRUEBAS).map(([k, p]) => [`data-p-${k}`, p.def]),
  );
}
