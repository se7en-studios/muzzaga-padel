import "./Navidad.css";

/**
 * Decoración navideña de la landing. Todo el CSS cuelga de
 * body:has(.navidad): si no se dibuja, la página queda como siempre.
 * Se prende y se apaga en lib/navidad.js.
 */

// Números "al azar" pero fijos: el servidor y el navegador dibujan lo mismo.
const azar = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const r1 = (n) => Math.round(n * 10) / 10;

/* ---------- Guirnalda ----------
   Un tramo de 520 px con tres puntos de sujeción y dos vanos desparejos: el
   cable cae en cada vano (una parábola, como un cable de verdad) y las
   bombitas cuelgan de él con separación y ángulo apenas distintos. El tramo
   se repite a lo ancho; el CSS muestra los que entran en la pantalla. */
const TRAMO = 520;
const ALTO = 62;
const Y_SUJECION = 7;
const VANOS = [
  { x0: 0, x1: 236, caida: 19, bombitas: 5 },
  { x0: 236, x1: TRAMO, caida: 27, bombitas: 6 },
];
const COLORES = ["rojo", "ambar", "verde", "azul"];

function armarTramo() {
  const cable = [];
  const bombitas = [];
  let n = 0;
  for (const v of VANOS) {
    const ancho = v.x1 - v.x0;
    // Bézier cuadrática: el punto de control baja el doble de la caída.
    cable.push(
      `M${v.x0} ${Y_SUJECION}Q${v.x0 + ancho / 2} ${Y_SUJECION + v.caida * 2} ${v.x1} ${Y_SUJECION}`,
    );
    for (let i = 0; i < v.bombitas; i++) {
      const t = (i + 0.62 + (azar(n + 3) - 0.5) * 0.34) / (v.bombitas + 0.24);
      const x = v.x0 + ancho * t;
      const y = Y_SUJECION + v.caida * 4 * t * (1 - t);
      // Pendiente del cable en ese punto: la bombita cuelga casi a plomo,
      // un poco arrastrada por el cable, más su propio desvío.
      const pendiente = (v.caida * 4 * (1 - 2 * t)) / ancho;
      const giro = ((Math.atan(pendiente) * 180) / Math.PI) * 0.45 + (azar(n + 11) - 0.5) * 15;
      const rad = (giro * Math.PI) / 180;
      bombitas.push({
        x: r1(x),
        y: r1(y),
        giro: r1(giro),
        color: COLORES[n % COLORES.length],
        // Centro del vidrio, para apoyar el halo encima.
        hx: r1(x - Math.sin(rad) * 16.5),
        hy: r1(y + Math.cos(rad) * 16.5),
        dur: r1(3.6 + azar(n + 23) * 2.6),
        demora: r1(-azar(n + 31) * 6),
      });
      n++;
    }
  }
  return { cable: cable.join(""), bombitas };
}

const GUIRNALDA = armarTramo();
const TRAMOS = 8;

/* ---------- Nieve ----------
   Los mismos 28 copos, en tres planos: los de lejos son chicos, nítidos y
   lentos; los de cerca, grandes, desenfocados y rápidos, con más deriva. */
const COPOS = Array.from({ length: 28 }, (_, i) => {
  const plano = i % 7 < 3 ? "lejos" : i % 7 < 6 ? "medio" : "cerca";
  const a = azar(i + 1);
  const b = azar(i + 51);
  const c = azar(i + 101);
  const medidas = {
    lejos: { s: 3 + a * 2.5, t: 17 + b * 7, dx: 8 + c * 8, w: 5.5 + a * 2 },
    medio: { s: 6 + a * 3.5, t: 11.5 + b * 4.5, dx: 16 + c * 14, w: 4.2 + a * 1.6 },
    cerca: { s: 12 + a * 5, t: 7.5 + b * 2.5, dx: 30 + c * 22, w: 3.2 + a * 1.2 },
  }[plano];
  return {
    plano,
    left: r1((i * 37 + a * 9) % 100),
    s: r1(medidas.s),
    t: r1(medidas.t),
    d: r1(-b * 24),
    dx: Math.round(medidas.dx * (i % 2 ? 1 : -1)),
    w: r1(medidas.w),
  };
});

function Bombita({ b }) {
  return (
    <g transform={`translate(${b.x} ${b.y}) rotate(${b.giro})`}>
      {/* Casquillo con sus dos vueltas de rosca. */}
      <rect x="-4.2" y="-1.5" width="8.4" height="9.5" rx="1.7" fill="url(#nl-casquillo)" />
      <path d="M-4.2 2.2h8.4M-4.2 5.1h8.4" stroke="#6f8f7c" strokeOpacity=".55" strokeWidth=".7" />
      {/* Vidrio. */}
      <path
        d="M-3.7 7.4C-8.6 11.4-9.2 19.2-5.6 23.3C-3 26.3 3 26.3 5.6 23.3C9.2 19.2 8.6 11.4 3.7 7.4Z"
        fill={`url(#nl-${b.color})`}
        stroke="#000"
        strokeOpacity=".28"
        strokeWidth=".6"
      />
      {/* Brillo interior (el filamento encendido) y reflejo del vidrio. */}
      <ellipse cx="0" cy="17" rx="3.4" ry="5.4" fill="url(#nl-filamento)" />
      <ellipse cx="-3.4" cy="13.2" rx="1.15" ry="3.3" fill="#fff" opacity=".7" transform="rotate(14 -3.4 13.2)" />
    </g>
  );
}

function Guirnalda() {
  return (
    <div className="navidad-luces" aria-hidden="true">
      {/* Degradés de las bombitas: se definen una vez para todos los tramos. */}
      <svg width="0" height="0" className="navidad-luces-defs">
        <defs>
          <linearGradient id="nl-casquillo" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#0f1a13" />
            <stop offset=".45" stopColor="#3b5546" />
            <stop offset="1" stopColor="#0c140f" />
          </linearGradient>
          <radialGradient id="nl-filamento">
            <stop offset="0" stopColor="#fffbe8" stopOpacity=".95" />
            <stop offset=".55" stopColor="#fff1c2" stopOpacity=".35" />
            <stop offset="1" stopColor="#fff1c2" stopOpacity="0" />
          </radialGradient>
          {[
            ["rojo", "#ffc9bd", "#f0312f", "#7d0914"],
            ["ambar", "#fff3c4", "#ffb21c", "#96580a"],
            ["verde", "#cdfbdc", "#1fbf69", "#075a36"],
            ["azul", "#d2e8ff", "#3792f5", "#0b438a"],
          ].map(([id, claro, medio, fondo]) => (
            <radialGradient key={id} id={`nl-${id}`} cx="42%" cy="46%" r="68%">
              <stop offset="0" stopColor={claro} />
              <stop offset=".5" stopColor={medio} />
              <stop offset="1" stopColor={fondo} />
            </radialGradient>
          ))}
        </defs>
      </svg>

      {Array.from({ length: TRAMOS }, (_, k) => (
        <div className="navidad-tramo" key={k}>
          <svg width={TRAMO} height={ALTO} viewBox={`0 0 ${TRAMO} ${ALTO}`}>
            {/* Cable: sombra, cable y un hilo más claro que lo hace trenzado. */}
            <path d={GUIRNALDA.cable} fill="none" stroke="#000" strokeOpacity=".35" strokeWidth="3.4" transform="translate(0 1.6)" />
            <path d={GUIRNALDA.cable} fill="none" stroke="#14261b" strokeWidth="2.4" strokeLinecap="round" />
            <path d={GUIRNALDA.cable} fill="none" stroke="#4c7a5f" strokeWidth=".9" strokeDasharray="4 6" strokeLinecap="round" />
            {/* Sujeciones (la última es la primera del tramo siguiente). */}
            {VANOS.map((v) => (
              <g key={v.x0} transform={`translate(${v.x0} 0)`}>
                <rect x="-3.4" y="0" width="6.8" height="9.5" rx="2" fill="#0d1711" />
                <rect x="-2" y="1.4" width="1.4" height="6.4" rx=".7" fill="#56705f" opacity=".7" />
              </g>
            ))}
            {GUIRNALDA.bombitas.map((b, i) => (
              <Bombita key={i} b={b} />
            ))}
          </svg>
          {/* Halos: van aparte, en HTML, para que el titileo sea solo opacidad. */}
          {GUIRNALDA.bombitas.map((b, i) => (
            <i
              key={i}
              className={`nl-halo nl-${b.color}`}
              style={{
                left: b.hx,
                top: b.hy,
                "--t": `${b.dur}s`,
                "--d": `${r1(b.demora - k * 1.3)}s`,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function Navidad() {
  return (
    <>
      <Guirnalda />
      <div className="navidad" aria-hidden="true">
        {COPOS.map((c, i) => (
          <i
            key={i}
            className={`copo-${c.plano}`}
            style={{
              left: `${c.left}%`,
              "--s": `${c.s}px`,
              "--t": `${c.t}s`,
              "--d": `${c.d}s`,
              "--dx": `${c.dx}px`,
              "--w": `${c.w}s`,
            }}
          />
        ))}
      </div>
    </>
  );
}
