import "./Navidad.css";

/**
 * Decoración navideña de la landing. Todo el CSS cuelga de
 * body:has(.navidad): si no se dibuja, la página queda como siempre.
 */
export default function Navidad() {
  return (
    <>
    <div className="navidad-luces" aria-hidden="true" />
    <div className="navidad" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            "--t": `${9 + (i % 7)}s`,
            "--d": `-${(i * 13) % 16}s`,
            "--s": `${6 + (i % 4) * 3}px`,
          }}
        />
      ))}
    </div>
    </>
  );
}
