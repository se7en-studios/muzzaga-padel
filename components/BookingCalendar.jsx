"use client";

import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { createBooking } from "../app/actions";
import { MaybePortal } from "./Portal";
import ScrollRow from "./ScrollRow";
import { scrollBehavior } from "../lib/motion";
import useMediaQuery from "../lib/useMediaQuery";
import {
  COURTS,
  isoWeekday,
  nextDays,
  priceForSlot,
  todayInClub,
} from "../lib/booking";
import { PICK_SLOT_EVENT } from "../lib/pickSlot";
import { toWhatsappNumber } from "../lib/phone";
import { trackEvent } from "../lib/analytics";
import { X } from "lucide-react";

// Celu parado/tablet chica, o celu acostado (mismo corte que la barra de abajo).
const DRAWER_QUERY = "(max-width: 768px), (max-width: 1180px) and (max-height: 500px)";

// El pase digital solo aparece después de reservar: su JS no se baja al abrir
// la landing, se pide al elegir un turno (llega antes de que se confirme).
const loadPassModal = () => import("./BookingPassModal");
// Un reintento por si el primer pedido falló (señal floja).
const BookingPassModal = lazy(() => loadPassModal().catch(loadPassModal));

const DAY_COUNT = 14;
const DIAS_LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const CLUB_WHATSAPP = "5492995974176";

function buildWhatsappUrl(bookingCode, booking) {
  const msg =
    `Hola Muzzaga! Reservé un turno desde la web [#${bookingCode}]:\n\n` +
    `Fecha: ${booking.date}\n` +
    `Horario: ${booking.startTime} a ${booking.endTime} hs\n` +
    `Cancha: ${booking.courtName}\n` +
    `Jugadores: ${booking.players}${booking.fullCourt ? " (cancha completa)" : ""}\n` +
    `Total: $${booking.total.toLocaleString("es-AR")}\n` +
    `A nombre de: ${booking.name} (${booking.phone})\n\n` +
    `¿Me confirman el turno?`;
  return `https://wa.me/${CLUB_WHATSAPP}?text=${encodeURIComponent(msg)}`;
}

// serverToday: el "hoy" con el que se renderizó el HTML (la home es ISR). Se
// usa para el primer render así server y cliente coinciden; después del
// montaje se corrige si ya cambió el día (ej. HTML cacheado antes de medianoche).
export default function BookingCalendar({
  serverToday,
  mpEnabled = false,
  payment = null,
  // Horario y días bloqueados de Configuración: de ahí sale qué días se ven
  // cerrados en el selector (antes se asumía "domingo cerrado" fijo).
  schedule = null,
  blockedDates = [],
}) {
  const [days, setDays] = useState(() => nextDays(DAY_COUNT, serverToday));
  const [activeDate, setActiveDate] = useState(days[0].iso);
  // Turno pedido desde afuera (widget "turnos libres hoy"): se selecciona
  // cuando llega la disponibilidad de ese día.
  const [pendingPick, setPendingPick] = useState(null);
  const [courtFilter, setCourtFilter] = useState("all");
  // Día cuyos horarios ya pasados se desplegaron (por defecto van colapsados).
  const [pastOpenFor, setPastOpenFor] = useState(null);
  const [slots, setSlots] = useState(null);
  const [slotsDate, setSlotsDate] = useState(null);
  // Canchas de Configuración (vienen con la disponibilidad); COURTS es el
  // default hasta que responde la API.
  const [courts, setCourts] = useState(COURTS);
  const [loadError, setLoadError] = useState(null);
  // Sube para volver a pedir la disponibilidad (botón "Reintentar").
  const [reloadKey, setReloadKey] = useState(0);
  // { "YYYY-MM-DD": { free, total, closed } } de los 14 días de la tira.
  const [resumenDias, setResumenDias] = useState({});
  // Filas del último día cargado: el esqueleto de carga mide lo mismo.
  const lastRowCount = useRef(7);
  // Contenedor estable de la grilla: al tocar "Reintentar" el botón se
  // desmonta, y el foco pasa acá en vez de caer en <body>.
  const gridAreaRef = useRef(null);
  const [selected, setSelected] = useState(null); // { courtId, start, end }
  // Hasta 768 el formulario es un drawer fijo sobre la página: va a <body> para
  // no quedar debajo del header y la barra inferior. En notebook va en línea.
  // El celu acostado (poco alto) también usa el drawer: en línea, el cerrar
  // quedaba bajo el header y "Confirmar turno" bajo la barra de abajo. La
  // misma query está en globals.css y anim-turnos.css (DRAWER_QUERY).
  const isDrawer = useMediaQuery(DRAWER_QUERY);
  const [form, setForm] = useState({
    playerName: "",
    playerPhone: "",
    playersCount: 4,
    fullCourt: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [confirmed, setConfirmed] = useState(null); // { bookingCode, whatsappUrl }
  const [isRemembered, setIsRemembered] = useState(false);
  const formRef = useRef(null);
  // Animaciones (app/secciones/anim-turnos.css): la grilla entra "picando"
  // fila por fila solo cuando la persona cambia de día o de cancha (no al
  // cargar la página, ahí ya está el giro atado al scroll).
  const [cascada, setCascada] = useState(false);
  // Pelota que viaja por debajo de la tira de días hasta el día elegido.
  const indicadorRef = useRef(null);
  const raizRef = useRef(null);

  // Marcador del encabezado: la pelota pica y el tablero "da vuelta" recién
  // cuando se ve (antes picaba al cargar, fuera de pantalla). Y el punto "en
  // vivo" se pausa cuando la sección no está a la vista.
  useEffect(() => {
    const sec = raizRef.current?.closest("#turnos");
    if (!sec || typeof IntersectionObserver === "undefined") return undefined;
    const vista = new IntersectionObserver(([e]) => {
      sec.classList.toggle("turnos-fuera", !e.isIntersecting);
    });
    vista.observe(sec);
    const marcador = sec.querySelector(".price-tag");
    let entrada = null;
    if (marcador) {
      entrada = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          sec.classList.add("turnos-marcador-vivo");
          entrada.disconnect();
        },
        { threshold: 0.9 },
      );
      entrada.observe(marcador);
    }
    return () => {
      vista.disconnect();
      entrada?.disconnect();
    };
  }, []);


  // Autocompletar datos del jugador frecuente guardados localmente
  useEffect(() => {
    try {
      const saved = localStorage.getItem("muzzaga_player_profile");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.playerName || parsed?.playerPhone) {
          setForm((f) => ({
            ...f,
            playerName: parsed.playerName || f.playerName,
            playerPhone: parsed.playerPhone || f.playerPhone,
          }));
          setIsRemembered(true);
        }
      }
    } catch {
      // Ignorar restricciones de almacenamiento local
    }
  }, []);

  useEffect(() => {
    const today = todayInClub();
    if (today !== days[0].iso) {
      setDays(nextDays(DAY_COUNT, today));
      setActiveDate(today);
    }
    // Solo al montar: el día no cambia mientras se renderiza.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onPick(e) {
      const { date, courtId, start } = e.detail || {};
      if (!date || !courtId || !start) return;
      userChoseDay.current = true;
      setAutoNotice(null);
      setCourtFilter("all");
      setConfirmed(null);
      setActiveDate(date);
      setPendingPick({ date, courtId, start });
    }
    window.addEventListener(PICK_SLOT_EVENT, onPick);
    return () => window.removeEventListener(PICK_SLOT_EVENT, onPick);
  }, []);

  function handleForgetProfile() {
    try {
      localStorage.removeItem("muzzaga_player_profile");
    } catch {}
    setIsRemembered(false);
    setForm((f) => ({ ...f, playerName: "", playerPhone: "" }));
  }

  // Antes el formulario aparecía al final de la lista de horarios, fuera de
  // pantalla: elegir un slot no daba ninguna señal de que había que
  // scrollear a mano para verlo.
  useEffect(() => {
    if (!selected || !formRef.current) return;
    formRef.current.scrollIntoView({
      behavior: scrollBehavior(),
      block: "center",
    });
    const firstInput = formRef.current.querySelector("input");
    firstInput?.focus({ preventScroll: true });
  }, [selected, isDrawer]);

  // En celu el formulario es un drawer fijo sobre la página: sin esto, la
  // landing de atrás se sigue moviendo al arrastrar sobre el fondo oscuro
  // (rubber-banding de iOS), como si el sitio se "bugueara" al elegir turno.
  useEffect(() => {
    if (!selected || !isDrawer) return;
    const root = document.documentElement;
    const scrollbar = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    if (scrollbar) root.style.paddingRight = `${scrollbar}px`;
    return () => {
      root.style.overflow = "";
      root.style.paddingRight = "";
    };
  }, [selected, isDrawer]);

  // Cuántos libres tiene cada día de la tira: un pedido para los 14 días.
  // Se vuelve a pedir al reservar (confirmed) para que los números no mientan.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/availability/summary?from=${days[0].iso}&days=${days.length}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.days) setResumenDias(data.days);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [days, reloadKey, confirmed?.bookingCode]);

  useEffect(() => {
    let cancelled = false;
    setSlots(null);
    setLoadError(null);
    fetch(`/api/availability?date=${activeDate}`)
      .then((res) => {
        if (!res.ok) throw new Error("request-failed");
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setSlots(data.slots);
        setSlotsDate(activeDate);
        const rows = new Set((data.slots || []).map((sl) => sl.start)).size;
        if (rows) lastRowCount.current = rows;
        if (data.courts?.length) setCourts(data.courts);
      })
      .catch(() => {
        if (!cancelled)
          setLoadError(
            "No pudimos cargar la disponibilidad. Probá de nuevo en un momento.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [activeDate, reloadKey]);

  useEffect(() => {
    // slotsDate evita elegir sobre la grilla del día anterior mientras carga la nueva.
    if (!pendingPick || !slots || slotsDate !== pendingPick.date) return;
    const slot = slots.find(
      (s) =>
        s.courtId === pendingPick.courtId &&
        s.start === pendingPick.start &&
        s.available,
    );
    setPendingPick(null);
    if (slot) pickSlot(slot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPick, slots, slotsDate]);

  const daysView = useMemo(
    () =>
      days.map((d) => ({
        ...d,
        closed: schedule
          ? !schedule[isoWeekday(d.iso)]?.open || blockedDates.includes(d.iso)
          : d.closed,
      })),
    [days, schedule, blockedDates],
  );
  const activeDay = daysView.find((d) => d.iso === activeDate);

  // Ubica la pelota de la tira de días debajo del día elegido. Solo
  // transform: el CSS hace el viaje (transición) y el pique (animación).
  useEffect(() => {
    const ind = indicadorRef.current;
    const row = ind?.parentElement;
    if (!row) return undefined;
    let frame = 0;
    const place = () => {
      const btn = row.querySelector(".booking-date-btn.active");
      if (!btn) return;
      ind.style.setProperty("--x", `${btn.offsetLeft + btn.offsetWidth / 2}px`);
      if (!ind.hasAttribute("data-listo")) {
        // La primera vez se ubica sin viajar desde la izquierda.
        frame = requestAnimationFrame(() => {
          ind.setAttribute("data-listo", "");
          row.setAttribute("data-indicador", "");
        });
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(row);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [activeDate, daysView]);

  // Si "hoy" ya no tiene turnos libres (de noche todos figuran "Finalizado",
  // o está cerrado/agotado) y la persona todavía no eligió un día, se salta
  // solo al próximo día con turnos, avisándole.
  const userChoseDay = useRef(false);
  const [autoNotice, setAutoNotice] = useState(null);
  useEffect(() => {
    if (userChoseDay.current || !slots || slotsDate !== activeDate) return undefined;
    if (activeDate !== daysView[0].iso) return undefined;
    if (slots.some((s) => s.available)) return undefined;
    let cancelled = false;
    (async () => {
      for (const day of daysView.slice(1, 8)) {
        if (day.closed) continue;
        try {
          const res = await fetch(`/api/availability?date=${day.iso}`);
          if (!res.ok) continue;
          const data = await res.json();
          if (!data.slots?.some((s) => s.available)) continue;
          if (cancelled || userChoseDay.current) return;
          setActiveDate(day.iso);
          setAutoNotice(
            `Hoy ya no quedan turnos libres: te mostramos ${day.fullLabel}.`,
          );
          return;
        } catch {
          // Si falla una consulta se prueba con el día siguiente.
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, slotsDate, activeDate]);

  const visibleSlots = useMemo(() => {
    if (!slots) return null;
    return courtFilter === "all"
      ? slots
      : slots.filter((s) => s.courtId === courtFilter);
  }, [slots, courtFilter]);

  // Horarios de hoy que ya pasaron en todas las canchas visibles. De tarde
  // eran varias filas de "Finalizado" antes del primer turno libre (en el
  // celu, casi una pantalla entera): van colapsadas en una sola línea.
  const pastTimes = useMemo(() => {
    if (!visibleSlots) return new Set();
    const times = [...new Set(visibleSlots.map((s) => s.start))];
    const past = times.filter((t) =>
      visibleSlots.filter((s) => s.start === t).every((s) => s.past),
    );
    // Uno solo no vale la línea extra; si pasaron todos, se muestran tal cual.
    if (past.length < 2 || past.length === times.length) return new Set();
    return new Set(past);
  }, [visibleSlots]);
  const showPast = pastOpenFor === activeDate;

  // Precio de la franja general (valle) entre los turnos visibles. En compu
  // cada cancha libre repetía "$60.000": ahora el precio aparece solo en los
  // turnos de tarifa pico que cuestan distinto (el general ya está arriba,
  // en la etiqueta de precio de la sección).
  const valleTotal = useMemo(
    () => visibleSlots?.find((s) => s.price?.band !== "pico" && s.price?.total > 0)?.price.total,
    [visibleSlots],
  );

  // Resumen arriba de la grilla: cuántos turnos libres quedan ese día (en
  // las canchas que se ven) y el primero, para tomarlo de un toque sin
  // recorrer la lista.
  const cargado = Boolean(visibleSlots) && slotsDate === activeDate;
  const libres = useMemo(
    () =>
      visibleSlots && slotsDate === activeDate
        ? visibleSlots.filter((s) => s.available && !s.past)
        : [],
    [visibleSlots, slotsDate, activeDate],
  );
  const diaLargo = activeDay
    ? `${DIAS_LARGOS[new Date(`${activeDay.iso}T12:00:00Z`).getUTCDay()]} ${activeDay.dayNumber} de ${MESES_LARGOS[Number(activeDay.iso.slice(5, 7)) - 1]}`
    : "";

  // Libres por día para la tira de días: el del día elegido sale de la
  // grilla (al instante, incluso después de reservar); el resto, del resumen.
  const libresDelDia = (iso) => {
    if (iso === slotsDate && slots) {
      return slots.filter((x) => x.available && !x.past).length;
    }
    const r = resumenDias[iso];
    return r && !r.closed ? r.free : null;
  };

  const selectedPricing = useMemo(() => {
    if (!selected) return null;
    // El precio lo calcula el server según la franja (pico/valle).
    return selected.price || priceForSlot(activeDate, selected.start);
  }, [activeDate, selected]);

  // Normalización de teléfono argentino (mínimo 10 dígitos útiles)
  const normalizedPhone = toWhatsappNumber(form.playerPhone);
  const isFormValid =
    form.playerName.trim().length >= 2 && normalizedPhone.length >= 10;

  function pickSlot(slot) {
    loadPassModal().catch(() => {});
    setSelected(slot);
    setSubmitError(null);
    setConfirmed(null);
    trackEvent("slot_selected", {
      courtId: slot.courtId,
      start: slot.start,
      date: activeDate,
    });
  }

  function markSlotTaken(courtId, start) {
    setSlots((prev) =>
      prev
        ? prev.map((s) =>
            s.courtId === courtId && s.start === start
              ? { ...s, available: false }
              : s,
          )
        : prev,
    );
  }

  async function handleConfirm(e) {
    e.preventDefault();
    if (!selected) return;
    // iPhone/iPad: Safari solo deja abrir otra pestaña en el mismo toque, no
    // después de esperar al servidor, así que WhatsApp no se abría y el
    // cliente tenía que encontrar el botón del pase. Se abre la pestaña ya
    // (en blanco) y cuando la reserva queda guardada se la manda a WhatsApp.
    const isIOS =
      /iP(hone|ad|od)/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    let waTab = null;
    if (isIOS) {
      try {
        waTab = window.open("about:blank", "_blank");
      } catch {
        waTab = null;
      }
    }
    setSubmitting(true);
    setSubmitError(null);
    const result = await createBooking({
      date: activeDate,
      courtId: selected.courtId,
      startTime: selected.start,
      endTime: selected.end,
      playerName: form.playerName,
      playerPhone: normalizedPhone,
      playersCount: form.playersCount,
      fullCourt: form.fullCourt,
    });
    setSubmitting(false);
    if (!result.ok) {
      try {
        waTab?.close();
      } catch {
        // ya cerrada
      }
      setSubmitError(result.error);
      if (result.error.includes("acaba de ocupar")) {
        markSlotTaken(selected.courtId, selected.start);
        setSelected(null);
      }
      return;
    }
    markSlotTaken(selected.courtId, selected.start);
    try {
      localStorage.setItem(
        "muzzaga_player_profile",
        JSON.stringify({
          playerName: form.playerName.trim(),
          playerPhone: form.playerPhone.trim(),
        }),
      );
      setIsRemembered(true);
      localStorage.setItem("muzzaga_has_booked", "1");
    } catch {}
    trackEvent("booking_submitted", {
      courtId: selected.courtId,
      start: selected.start,
      date: activeDate,
      bookingCode: result.bookingCode,
    });
    const whatsappUrl = buildWhatsappUrl(result.bookingCode, result.booking);
    // El cajón se cierra: quedaba abierto detrás del pase, con el formulario de
    // un turno que ya es tuyo.
    setSelected(null);
    setConfirmed({
      bookingCode: result.bookingCode,
      booking: result.booking,
      whatsappUrl,
    });
    if (waTab && !waTab.closed) {
      waTab.location.href = whatsappUrl;
    } else {
      window.open(whatsappUrl, "_blank", "noopener");
    }
  }

  return (
    <div
      className={`booking-calendar${selected && !isDrawer ? " con-form" : ""}`}
      id="reservar"
      ref={raizRef}
    >
      <ScrollRow
        className="booking-dates"
        role="group"
        aria-label="Elegí el día"
      >
        {daysView.map((day) => {
          const n = day.closed ? null : libresDelDia(day.iso);
          return (
          <button
            key={day.iso}
            type="button"
            className={`booking-date-btn${day.iso === activeDate ? " active" : ""}${day.closed ? " is-closed" : ""}${n !== null ? " con-libres" : ""}${n === 0 ? " is-lleno" : ""}`}
            onClick={() => {
              userChoseDay.current = true;
              setAutoNotice(null);
              if (day.iso !== activeDate) setCascada(true);
              setActiveDate(day.iso);
              setSelected(null);
              setConfirmed(null);
            }}
            aria-pressed={day.iso === activeDate}
          >
            {/* Tres renglones, siempre en el mismo lugar: el día, el número y
                abajo el estado (libres, lleno o cerrado). "Finde" es una
                marca chica en la esquina: no comparte renglón con el día. */}
            {day.isWeekend && (
              <span className="booking-date-finde">
                <span className="sr-only">Fin de semana, </span>
                <span aria-hidden="true">Finde</span>
              </span>
            )}
            <span className="booking-date-day">{day.dayName}</span>
            <span className="booking-date-num">{day.dayNumber}</span>
            <span className="booking-date-month">{day.monthName}</span>
            {/* Cartel visible de "cerrado" (el lector ya escucha ", cerrado"):
                lleva una cruz dibujada, no depende solo del color. */}
            {day.closed && (
              <span className="booking-date-estado is-cerrado" aria-hidden="true">
                Cerrado
              </span>
            )}
            {day.closed && <span className="sr-only">, cerrado</span>}
            {n !== null && (
              <span className={`booking-date-estado ${n === 0 ? "is-lleno" : "is-libres"}`}>
                <span className="sr-only">, </span>
                {n === 0 ? (
                  "Lleno"
                ) : (
                  <>
                    <b>{n}</b> libre{n === 1 ? "" : "s"}
                  </>
                )}
              </span>
            )}
          </button>
          );
        })}
        <span className="booking-dias-indicador" ref={indicadorRef} aria-hidden="true">
          <span key={activeDate} className="booking-dias-pelota" />
        </span>
      </ScrollRow>

      <ScrollRow className="booking-court-tabs">
        <button
          type="button"
          className={`booking-court-tab${courtFilter === "all" ? " active" : ""}`}
          onClick={() => {
            if (courtFilter !== "all") setCascada(true);
            setCourtFilter("all");
          }}
          aria-pressed={courtFilter === "all"}
        >
          Todas<span className="booking-court-wide"> las canchas</span>
        </button>
        {courts.map((court) => (
          <button
            key={court.id}
            type="button"
            className={`booking-court-tab${courtFilter === court.id ? " active" : ""}`}
            onClick={() => {
              if (courtFilter !== court.id) setCascada(true);
              setCourtFilter(court.id);
            }}
            aria-pressed={courtFilter === court.id}
          >
            {court.name}
            <span className="booking-court-wide"> ({court.type})</span>
          </button>
        ))}
      </ScrollRow>

      <div ref={gridAreaRef} tabIndex={-1} className="booking-grid-area">
        {autoNotice && (
          <p className="booking-auto-notice" role="status">
            {autoNotice}
          </p>
        )}

        {activeDay?.closed && (
          <p className="booking-empty booking-empty-closed">
            El club está cerrado ese día. Elegí otro día.
          </p>
        )}

        {!activeDay?.closed && loadError && (
          <div className="booking-empty booking-error" role="alert">
            <p>{loadError}</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                gridAreaRef.current?.focus({ preventScroll: true });
                setReloadKey((k) => k + 1);
              }}
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Mientras carga: la grilla vacía con el alto final (antes era un
            renglón de texto y la grilla aparecía de golpe, empujando todo). */}
        {!activeDay?.closed && !loadError && !visibleSlots && (
          <div
            className="booking-matrix-container is-loading"
            style={{
              "--court-columns": courtFilter === "all" ? courts.length : 1,
            }}
            role="status"
            aria-label="Cargando disponibilidad"
          >
            <div className="booking-matrix-header" aria-hidden="true">
              <div>Horario</div>
              {(courtFilter === "all"
                ? courts
                : courts.filter((c) => c.id === courtFilter)
              ).map((c) => (
                <div key={c.id}>
                  {c.name}
                  <span className="booking-court-wide"> ({c.type})</span>
                </div>
              ))}
            </div>
            {Array.from({ length: lastRowCount.current }, (_, i) => (
              <div key={i} className="booking-matrix-row" aria-hidden="true">
                <div className="booking-matrix-time-col">
                  <span className="skeleton-bar" style={{ width: 44 }} />
                </div>
                {(courtFilter === "all"
                  ? courts
                  : courts.filter((c) => c.id === courtFilter)
                ).map((c) => (
                  <div key={c.id} className="booking-slot is-skeleton">
                    <span className="skeleton-bar" style={{ width: "46%" }} />
                    <span className="skeleton-bar" style={{ width: 72 }} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Mientras carga se muestra igual (con "Buscando…"), así la grilla
            no salta cuando llegan los turnos. */}
        {!activeDay?.closed && !loadError && (
          <div className="booking-dia-resumen">
            {/* El día y, pegado, cuántos turnos le quedan: un solo renglón
                de texto (antes el número iba en una píldora verde). */}
            <p className="booking-dia-titulo" role="status">
              <span className="booking-dia-nombre">
                {activeDay?.iso === days[0].iso ? "Hoy, " : ""}
                {diaLargo}
              </span>{" "}
              {cargado ? (
                <span className={`booking-dia-libres${libres.length ? "" : " is-cero"}`}>
                  {libres.length === 0 ? (
                    "Sin turnos libres"
                  ) : (
                    <>
                      <b>{libres.length}</b>{" "}
                      {libres.length === 1 ? "turno libre" : "turnos libres"}
                    </>
                  )}
                </span>
              ) : (
                <span className="booking-dia-libres is-cargando">Buscando turnos…</span>
              )}
            </p>
            {/* Acceso rápido: el próximo turno libre, con la hora y la cancha
                como datos. Toma ese turno, igual que tocarlo en la grilla. */}
            {(!cargado || libres.length > 0) && !selected && (
              <button
                type="button"
                className="booking-dia-primero"
                disabled={!cargado}
                onClick={() => cargado && pickSlot(libres[0])}
              >
                <span className="bdp-rotulo">Próximo turno libre</span>
                {cargado ? (
                  <span className="bdp-datos">
                    <span className="sr-only">: </span>
                    <span className="bdp-hora">{libres[0].start}</span>
                    {courtFilter === "all" && courts.length > 1 && (
                      <span className="bdp-cancha">
                        <span className="sr-only">, </span>
                        {courts.find((c) => c.id === libres[0].courtId)?.name || ""}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="bdp-datos bdp-buscando">Buscando…</span>
                )}
                <span className="bdp-accion">
                  <span className="sr-only">. </span>
                  Tomar
                  <span className="booking-dia-flecha" aria-hidden="true">→</span>
                </span>
              </button>
            )}
          </div>
        )}

        {!activeDay?.closed && !loadError && visibleSlots && (
          <div
            key={courtFilter}
            className={`booking-matrix-container${cascada ? " is-cascada" : ""}`}
            style={{
              "--court-columns": courtFilter === "all" ? courts.length : 1,
            }}
          >
            {/* Encabezado de columnas de canchas */}
            <div className="booking-matrix-header">
              <div>Horario</div>
              {(courtFilter === "all"
                ? courts
                : courts.filter((c) => c.id === courtFilter)
              ).map((c) => (
                <div key={c.id}>
                  {c.name}
                  <span className="booking-court-wide"> ({c.type})</span>
                </div>
              ))}
            </div>

            {/* Filas de la matriz por horario */}
            {/* Sin .sort(): los horarios ya vienen en orden de la noche, y un
                00:30 (club abierto pasada la medianoche) iría primero. */}
            {pastTimes.size > 0 && (
              <button
                type="button"
                className="booking-past-toggle"
                aria-expanded={showPast}
                onClick={() => setPastOpenFor(showPast ? null : activeDate)}
              >
                <span>
                  {pastTimes.size} horarios de hoy ya pasaron
                </span>
                <span className="booking-past-toggle-action">
                  {showPast ? "Ocultar" : "Ver"}
                </span>
              </button>
            )}
            {[...new Set(visibleSlots.map((s) => s.start))]
              .filter((time) => showPast || !pastTimes.has(time))
              .map((time, fila) => {
              const rowEnd = visibleSlots.find((s) => s.start === time)?.end;
              const rowCourts =
                courtFilter === "all"
                  ? courts
                  : courts.filter((c) => c.id === courtFilter);

              // Horario que ya pasó en todas las canchas: un renglón gris y bajo.
              const pasada = visibleSlots
                .filter((s) => s.start === time)
                .every((s) => s.past);

              return (
                <div
                  key={time}
                  className={`booking-matrix-row${pasada ? " is-pasada" : ""}`}
                  style={{ "--fila": fila }}
                >
                  <div className="booking-matrix-time-col">
                    <strong>{time}</strong>
                    <span>{rowEnd ? `a ${rowEnd}` : "hs"}</span>
                  </div>

                  {rowCourts.map((court) => {
                    const slot = visibleSlots.find(
                      (s) => s.courtId === court.id && s.start === time,
                    );
                    if (!slot) {
                      return (
                        <div
                          key={court.id}
                          className="booking-slot taken"
                          style={{
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                        >
                          <span
                            style={{
                              fontSize: 12,
                              color: "var(--color-muted)",
                            }}
                          >
                            No disponible
                          </span>
                        </div>
                      );
                    }

                    const isSelected =
                      selected?.courtId === slot.courtId &&
                      selected?.start === slot.start;

                    // Precio solo si esta franja (pico) cuesta distinto de la general.
                    const precioDistinto =
                      slot.available &&
                      slot.price?.total > 0 &&
                      slot.price.band === "pico" &&
                      slot.price.total !== valleTotal;

                    // El nombre accesible empieza con el texto visible ("Cancha 1
                    // Reservar") y suma la hora y el estado.
                    return (
                      <button
                        key={`${slot.courtId}-${slot.start}`}
                        type="button"
                        className={`booking-slot${slot.available ? "" : " taken"}${slot.past ? " past" : ""}${isSelected ? " selected" : ""}`}
                        disabled={!slot.available}
                        onClick={() => pickSlot(slot)}
                        aria-label={`${court.name} ${isSelected ? "Tu selección" : slot.available ? "Reservar" : slot.past ? "Finalizado" : "Ocupado"}, ${slot.start} hs${slot.available && !isSelected ? ", disponible" : ""}`}
                      >
                        <span className="slot-meta" style={{ fontWeight: 600 }}>
                          {court.name}
                        </span>{" "}
                        <span className="slot-badge">
                          {isSelected
                            ? "Tu selección ✓"
                            : slot.available
                              ? "Reservar"
                              : slot.past
                                ? "Finalizado"
                                : "Ocupado"}
                        </span>
                        {/* En compu, a la derecha: el precio solo si es la
                            tarifa pico (distinta de la general). En celu no
                            entra. */}
                        {precioDistinto && (
                          <span className="slot-price" aria-hidden="true">
                            <strong>${slot.price.total.toLocaleString("es-AR")}</strong>
                            <span className="slot-price-cta">Tarifa pico</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selected && selectedPricing && (
        <MaybePortal enabled={isDrawer}>
          <div
            className="booking-drawer-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelected(null);
            }}
          >
            <form
              className="booking-form"
              ref={formRef}
              onSubmit={handleConfirm}
              role={isDrawer ? "dialog" : undefined}
              aria-modal={isDrawer || undefined}
              aria-label="Confirmar reserva"
            >
              {isDrawer && <div className="booking-drawer-handle" aria-hidden="true" />}

              <div className="booking-form-header">
                <div className="booking-form-top">
                  <div>
                    <span className="booking-badge-court">
                      <img src="/img/iconos/pelota.webp" alt="" width={18} height={18} className="icono-3d booking-badge-3d" aria-hidden="true" />{" "}
                      {courts.find((c) => c.id === selected.courtId)?.name || "Cancha de cristal"}
                    </span>
                    <h3 className="booking-form-title">Confirmar tu turno</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="booking-drawer-close-btn"
                    aria-label="Cerrar formulario"
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>

                <div className="booking-slot-summary-card">
                  <div className="booking-summary-main">
                    <div className="booking-summary-time">
                      <span className="summary-label">Día y horario</span>
                      <strong>
                        {activeDay?.dayName} {activeDay?.dayNumber} {activeDay?.monthName}
                        <span
                          key={selected.start}
                          className="booking-summary-hours"
                        >
                          {selected.start} a {selected.end} hs
                        </span>
                      </strong>
                    </div>
                    <div className="booking-summary-price">
                      <span className="summary-label">Total del turno</span>
                      {/* Tanteador: cada cifra da vuelta como una ficha del
                          marcador cuando cambia el precio (pico/valle). */}
                      <strong
                        key={selectedPricing.total}
                        className="summary-price-tag"
                      >
                        {/* El lector de pantalla lee el precio entero, no
                            cifra por cifra. */}
                        <span className="sr-only">
                          ${selectedPricing.total.toLocaleString("es-AR")}
                        </span>
                        {[...`$${selectedPricing.total.toLocaleString("es-AR")}`].map(
                          (ch, i) => (
                            <span
                              key={i}
                              className="tanteo-ficha"
                              style={{ "--i": i }}
                              aria-hidden="true"
                            >
                              {ch}
                            </span>
                          ),
                        )}
                      </strong>
                      <span className="summary-price-sub">${selectedPricing.perPlayer.toLocaleString("es-AR")} c/u (4p)</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="booking-inputs-group">
                <label className="booking-input-label">
                  <span>Tu nombre y apellido</span>
                  <div className="booking-input-wrap">
                    <img src="/img/iconos/biblioteca/icono-jugador.webp" alt="" width={24} height={24} className="icono-3d booking-input-3d" aria-hidden="true" />
                    <input
                      type="text"
                      name="name"
                      autoComplete="name"
                      autoCapitalize="words"
                      enterKeyHint="next"
                      required
                      placeholder="Ej. Lucas Rossi"
                      value={form.playerName}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, playerName: e.target.value }))
                      }
                    />
                  </div>
                </label>

                <label className="booking-input-label">
                  <span>WhatsApp (para confirmar el turno)</span>
                  <div className="booking-input-wrap">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="#25D366" aria-hidden="true">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                    </svg>
                    <input
                      type="tel"
                      name="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      enterKeyHint="send"
                      required
                      placeholder="Ej. 299 597 4176"
                      value={form.playerPhone}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, playerPhone: e.target.value }))
                      }
                    />
                  </div>
                </label>
              </div>

              {isRemembered && (
                <div className="booking-remembered-chip">
                  <span>✓ Datos listos para reservar en 1 toque</span>
                  <button
                    type="button"
                    onClick={handleForgetProfile}
                    className="booking-forget-btn"
                  >
                    Cambiar
                  </button>
                </div>
              )}

              {submitError && (
                <div className="booking-error" role="alert">
                  <p>{submitError}</p>
                  {/* Si la reserva no se pudo guardar, que no se pierda el
                      cliente: el mismo pedido, armado, para mandar por WhatsApp. */}
                  {!submitError.includes("acaba de ocupar") && (
                    <a
                      className="booking-error-wa"
                      href={`https://wa.me/${CLUB_WHATSAPP}?text=${encodeURIComponent(
                        `Hola Muzzaga! Quiero reservar la ${courts.find((c) => c.id === selected.courtId)?.name || "cancha"} el ${activeDay?.dayName || ""} ${activeDay?.dayNumber || ""} ${activeDay?.monthName || ""} de ${selected.start} a ${selected.end} hs.${form.playerName.trim() ? ` Soy ${form.playerName.trim()}.` : ""}`,
                      )}`}
                      target="_blank"
                      rel="noopener"
                    >
                      Pedirlo por WhatsApp →
                    </a>
                  )}
                </div>
              )}

              <button
                type="submit"
                className="booking-submit-btn"
                disabled={submitting || !isFormValid}
              >
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                </svg>
                <span>{submitting ? "Confirmando reserva…" : "Confirmar turno por WhatsApp"}</span>
                <span className="booking-btn-arrow" aria-hidden="true">→</span>
              </button>

              {/* Con el formulario vacío es una ayuda neutra (antes salía en
                  naranja, como un error, antes de escribir nada); el aviso de
                  lo que falta aparece cuando ya empezaste a completarlo. */}
              {!isFormValid && !submitting && (
                !form.playerName.trim() && !form.playerPhone.trim() ? (
                <p className="booking-missing is-ayuda" aria-live="polite">
                  Completá tu nombre y tu WhatsApp para confirmar.
                </p>
                ) : (
                <p className="booking-missing" aria-live="polite">
                  {form.playerName.trim().length < 2
                    ? "Falta tu nombre para guardar el turno."
                    : "Falta tu WhatsApp: con característica, sin 0 ni 15 (ej. 299 597 4176)."}
                </p>
                )
              )}

              <div className="booking-guarantee-note">
                <span><img src="/img/iconos/biblioteca/icono-candado.webp" alt="" width={18} height={18} className="icono-3d booking-note-3d" aria-hidden="true" /> Confirmás con una seña por WhatsApp · Pago rápido</span>
              </div>
            </form>
          </div>
        </MaybePortal>
      )}

      {confirmed && (
        <>
          <div className="booking-confirm-form">
            <svg
              className="confirm-check-icon"
              viewBox="0 0 52 52"
              width="40"
              height="40"
              aria-hidden="true"
            >
              <circle
                className="confirm-check-circle"
                cx="26"
                cy="26"
                r="24"
                fill="none"
              />
              <path
                className="confirm-check-mark"
                fill="none"
                d="M14 27l7 7 16-16"
              />
            </svg>
            <p className="booking-confirm-summary">
              ¡Turno reservado! Código <strong>{confirmed.bookingCode}</strong>.
            </p>
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginTop: 10,
              }}
            >
              <a
                href={confirmed.whatsappUrl}
                target="_blank"
                rel="noopener"
                className="btn btn-whatsapp"
                style={{ flex: 1, justifyContent: "center", gap: 8 }}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="currentColor"
                >
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                </svg>
                Abrir WhatsApp →
              </a>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmed({ ...confirmed, showModal: true })}
              >
                Ver pase digital y seña
              </button>
            </div>
          </div>

          <Suspense fallback={null}>
          <BookingPassModal
            bookingCode={confirmed.bookingCode}
            booking={confirmed.booking}
            whatsappUrl={confirmed.whatsappUrl}
            onClose={() => {
              setConfirmed(null);
              // Le avisa al cartel "Instalar app" que ya hubo una reserva.
              window.dispatchEvent(new Event("muzzaga:booked"));
            }}
            mpEnabled={mpEnabled}
            payment={payment}
          />
          </Suspense>
        </>
      )}
    </div>
  );
}
