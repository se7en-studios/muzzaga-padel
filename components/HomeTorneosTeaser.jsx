"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLightbox } from "./LightboxProvider";
import { CLUB_INFO } from "../data/club";
import { formatARS } from "../lib/format";
import { tournamentDateText } from "../lib/tournament";
import { useVista } from "../lib/useVista";
import { usePrueba } from "../lib/usePrueba";

// Fotos y textos: Configuración → Sitio web → Torneos en el inicio.
const FEATURED_SLOTS = [
  "torneo-1",
  "torneo-2",
  "torneo-3",
  "torneo-4",
  "torneo-5",
];

const MESES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

const WA_TORNEO = `https://wa.me/${CLUB_INFO.phoneRaw}?text=${encodeURIComponent(
  "¡Hola Muzzaga! Quiero información sobre fecha e inscripción para el próximo torneo.",
)}`;

/** Medalla según la leyenda que carga el admin ("1er puesto…", "2do…"). */
function medalla(caption = "") {
  if (/\b(1|1er|1ro|primer)\s*(°|º)?\s*puesto|campe[oó]n/i.test(caption))
    return "oro";
  if (/\b(2|2do|segundo)\s*(°|º)?\s*puesto|subcampe/i.test(caption))
    return "plata";
  if (/\b(3|3er|3ro|tercer)\s*(°|º)?\s*puesto/i.test(caption)) return "bronce";
  return null;
}
const PUESTO = { oro: "1°", plata: "2°", bronce: "3°" };

/** Caracteres sueltos para el marcador de paletas (cada uno da la vuelta). */
function Paletas({ texto }) {
  return [...texto].map((ch, i) => (
    <span key={i} className="tn-flip" style={{ "--i": i }}>
      {ch}
    </span>
  ));
}

/** Días que faltan para el torneo (en el navegador: la página está cacheada). */
function useCuenta(iso) {
  const [txt, setTxt] = useState("");
  useEffect(() => {
    if (!iso) return;
    const [y, m, d] = iso.split("-").map(Number);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const dias = Math.round((new Date(y, m - 1, d) - hoy) / 86400000);
    if (dias < 0 || dias > 99) return;
    setTxt(dias === 0 ? "hoy" : dias === 1 ? "mañana" : `en ${dias} días`);
  }, [iso]);
  return txt;
}

/** Llave decorativa: cuartos → semis → final → copa. Solo adorno (compu). */
function Llave() {
  return (
    <div className="tn-llave" aria-hidden="true">
      <div className="tn-llave-col">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="tn-llave-col">
        <i />
        <i />
      </div>
      <div className="tn-llave-col">
        <i className="tn-llave-vos">¿Tu pareja?</i>
      </div>
      <span className="tn-llave-copa">🏆</span>
    </div>
  );
}

/**
 * Copita del cuadro de honor: dibujo propio, hecho a medida para esta
 * cabecera (no es un ícono reutilizado). Copa naranja de la marca con asas y
 * pie en el color del texto, y una pelota de pádel asomando adentro.
 */
function Copita() {
  return (
    <svg viewBox="0 0 40 40" focusable="false">
      <defs>
        <linearGradient id="copita-copa" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffa55c" />
          <stop offset="0.5" stopColor="#e8722a" />
          <stop offset="1" stopColor="#b84c0c" />
        </linearGradient>
        <radialGradient id="copita-pelota" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#f4ff8a" />
          <stop offset="0.55" stopColor="#d7f03a" />
          <stop offset="1" stopColor="#9fba16" />
        </radialGradient>
      </defs>
      {/* Asas */}
      <path
        className="copita-tinta-trazo"
        d="M11 11.5H6.2c.2 6 2.6 9 7.2 10M29 11.5h4.8c-.2 6-2.6 9-7.2 10"
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* La pelota asoma por el borde */}
      <g className="copita-pelota">
        <circle cx="20" cy="8.6" r="5.6" fill="url(#copita-pelota)" />
        <path d="M15.6 6.2c2.6 1 4.2 3 4.6 6" fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="1.1" strokeLinecap="round" />
      </g>
      {/* Copa */}
      <path d="M9.6 9h20.8v6.2c0 6.6-4.4 11-10.4 11S9.6 21.8 9.6 15.2z" fill="url(#copita-copa)" />
      <path d="M9.6 9h20.8v2.4H9.6z" fill="#fff" fillOpacity=".22" />
      <path d="M13.2 13.4c0 4.4 1.4 7.2 3.8 8.8" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.5" strokeLinecap="round" />
      {/* Pie */}
      <path d="M17.6 25.6h4.8l.8 4.4h-6.4z" fill="#b84c0c" />
      <rect className="copita-tinta" x="11.4" y="29.6" width="17.2" height="4" rx="1.6" />
      <rect className="copita-tinta" x="8.6" y="33.2" width="22.8" height="4.2" rx="1.8" />
      <rect x="16" y="30.8" width="8" height="1.7" rx=".85" fill="#e8722a" />
    </svg>
  );
}

/** `tournament`: el próximo con inscripción abierta (lo crea el admin en Torneos). */
export default function HomeTorneosTeaser({ photos, tournament }) {
  const openLightbox = useLightbox();
  // PRUEBA "copa" (lib/pruebas.js): "actual" = emoji, "trofeo" = el ícono 3D
  // del sitio, "propia" = la copita dibujada para esta cabecera. La placa de
  // madera de los pies (prueba "honor") es solo CSS (app/secciones/pruebas.css).
  const copa = usePrueba("copa");
  const featured = FEATURED_SLOTS.map((id) => ({ id, ...photos[id] })).filter(
    (p) => p.src,
  );
  // "2026-09-12" → 12 / SEP para el marcador; sin fecha, signos de pregunta.
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(tournament?.date || "")
    ? tournament.date
    : "";
  const day = iso ? iso.slice(8, 10) : "";
  const month = iso ? MESES[Number(iso.slice(5, 7)) - 1] : "";
  const cuenta = useCuenta(tournament ? iso : "");
  const sectionRef = useRef(null);
  const aficheRef = useRef(null);
  const honorRef = useRef(null);
  const podioRef = useRef(null);
  useVista(sectionRef, 0);
  useVista(aficheRef, 0.45);
  useVista(honorRef, 0.9);
  useVista(podioRef, 0.35);
  const parejas = tournament
    ? tournament.categories.reduce((n, c) => n + (c.pairs || 0), 0)
    : 0;

  return (
    <section
      id="torneos"
      className="section-turnos"
      style={{ background: "var(--bg-surface)" }}
      ref={sectionRef}
    >
      <div className="container">
        <div className="section-header-row tn-cabecera">
          <div>
            <span
              className="badge-linear badge-amber"
              style={{ marginBottom: 6 }}
            >
              Competencia y comunidad
            </span>
            <h2 className="section-title">Torneos en Muzzaga</h2>
            <p className="section-desc">
              Torneos por categoría todo el año. Anotate para el próximo y mirá
              a los últimos campeones.
            </p>
          </div>
        </div>

        {tournament && (
          <>
            {/* PRÓXIMO TORNEO: afiche sobre la cancha azul. La fecha va en un
                marcador de LED y el nombre en letra de cartel. */}
            <article
              className={`tn-afiche tc-cartel ${tournament ? "is-abierto" : "is-pronto"}`}
              aria-labelledby="tn-afiche-titulo"
              ref={aficheRef}
            >
              <span className="tn-afiche-fondo" aria-hidden="true">
                Torneo
              </span>
              <span className="tn-afiche-pelota" aria-hidden="true" />

              <p className="tn-afiche-kicker">
                <i aria-hidden="true" />
                {tournament ? "Inscripción abierta" : "Próximo torneo"}
                {/* Cuenta regresiva solo con fecha real; aparece al final de la
                    línea (no corre nada de lugar). */}
                {cuenta && (
                  <span className="tn-cuenta">
                    <span aria-hidden="true">
                      · <Paletas texto={cuenta} />
                    </span>
                    <span className="sr-only">, {cuenta}</span>
                  </span>
                )}
              </p>

              <div className="tn-afiche-main">
                <div className="tn-led" aria-hidden="true">
                  <span className="tn-led-label">Fecha</span>
                  <strong className="tn-led-num">
                    <Paletas texto={day || "¿?"} />
                  </strong>
                  <span className="tn-led-mes">{day ? month : "Pronto"}</span>
                </div>
                <div className="tn-afiche-cabeza">
                  <h3 id="tn-afiche-titulo" className="tn-afiche-titulo">
                    {tournament ? tournament.name : "Se viene el próximo"}
                  </h3>
                  {tournament ? (
                    <p className="tn-afiche-fecha">
                      {tournamentDateText(tournament.date, tournament.dateEnd)}
                    </p>
                  ) : (
                    <p className="tn-sello">Fecha a confirmar</p>
                  )}
                </div>
              </div>

              {tournament ? (
                <ul className="tn-datos" aria-label="Datos del torneo">
                  {tournament.price > 0 && (
                    <li className="tn-dato-precio">
                      <b>{formatARS(tournament.price)}</b> por pareja
                    </li>
                  )}
                  {tournament.categories.map((c) => (
                    <li key={c.id || c.name}>{c.name}</li>
                  ))}
                  {parejas > 0 && (
                    <li className="tn-dato-parejas">
                      {parejas}{" "}
                      {parejas === 1 ? "pareja anotada" : "parejas anotadas"}
                    </li>
                  )}
                </ul>
              ) : (
                <p className="tn-afiche-desc">
                  Escribinos y te avisamos la fecha y las categorías apenas estén
                  definidas.
                </p>
              )}

              <Llave />

              {tournament ? (
                <Link href="/torneos#inscripcion" className="tn-afiche-cta">
                  Inscribir mi pareja <span aria-hidden="true">→</span>
                </Link>
              ) : (
                <a
                  href={WA_TORNEO}
                  target="_blank"
                  rel="noopener"
                  className="tn-afiche-cta"
                >
                  Anotarme por WhatsApp <span aria-hidden="true">→</span>
                </a>
              )}
            </article>
          </>
        )}

        {/* CUADRO DE HONOR: tira que se desliza en el celu; cada ganador con
            su medalla y el marco del color del puesto (según la leyenda). */}
        <div className="tn-honor-cabeza" ref={honorRef}>
          <h3 className="tn-honor">
            {copa === "propia" ? (
              <span className="tn-honor-copa is-dibujada" aria-hidden="true">
                <Copita />
              </span>
            ) : copa === "trofeo" ? (
              <span className="tn-honor-copa is-propia" aria-hidden="true">
                <Image
                  src="/img/iconos/biblioteca/icono-trofeo.webp"
                  alt=""
                  width={34}
                  height={34}
                />
              </span>
            ) : (
              <span className="tn-honor-copa" aria-hidden="true">
                🏆
              </span>
            )}
            Cuadro de honor
          </h3>
          <Link href="/torneos" className="tn-honor-link">
            Ver galería<span className="tn-solo-ancho"> completa</span>{" "}
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        {featured.length > 0 && (
          <ul
            className="tn-podio"
            aria-label="Fotos de ganadores y jugadores"
            ref={podioRef}
          >
            {featured.map((photo, i) => {
              const medal = medalla(photo.caption);
              return (
                <li
                  key={photo.id}
                  className={`tn-foto${medal ? ` is-${medal}` : ""}`}
                  style={{ "--i": i }}
                >
                  <button
                    type="button"
                    className="tn-foto-btn"
                    onClick={() => openLightbox(photo.src, photo.alt)}
                    aria-label={`Ampliar foto: ${photo.caption || photo.alt}`}
                  >
                    <Image
                      src={photo.src}
                      alt={photo.alt || ""}
                      fill
                      loading="lazy"
                      sizes="(max-width: 640px) 66vw, (max-width: 1023px) 36vw, 280px"
                      className="tn-foto-img"
                    />
                  </button>
                  {/* Medalla y leyenda van debajo: nada tapa la foto ni el
                      cartel del premio. */}
                  {(medal || photo.caption) && (
                    <p className="tn-foto-pie">
                      {medal && (
                        <span
                          className={`tn-medalla is-${medal}`}
                          aria-hidden="true"
                        >
                          {PUESTO[medal]}
                        </span>
                      )}
                      {photo.caption && (
                        <span className="tn-foto-cap">{photo.caption}</span>
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {/* Sin torneo abierto (lo más común): primero el cuadro de honor con
            las fotos reales y el aviso queda en una banda de una línea. */}
        {!tournament && (
          <p className="tn-pronto-banda">
            <span className="tn-pronto-banda-txt">
              <i aria-hidden="true" />
              <b>Próximo torneo:</b> fecha a confirmar
            </span>
            <a
              href={WA_TORNEO}
              target="_blank"
              rel="noopener"
              className="tn-pronto-banda-cta"
            >
              Avisame por WhatsApp <span aria-hidden="true">→</span>
            </a>
          </p>
        )}
      </div>
    </section>
  );
}
