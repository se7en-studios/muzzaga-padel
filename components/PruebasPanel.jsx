"use client";

import { useEffect, useState } from "react";
import { PRUEBAS } from "../lib/pruebas";
import { elegirPrueba, usePrueba } from "../lib/usePrueba";

// Panel para comparar las pruebas de diseño. SOLO en localhost: app/layout.js
// lo monta únicamente con NODE_ENV === "development".
//
// - Lo elegido se guarda en este navegador (localStorage).
// - También se puede fijar por dirección, sin guardar:
//     /?p=beelup:trineo,pizarra:actual     (y &panel=0 para esconder el panel)

const CLAVE = "muzzaga-pruebas";

function Fila({ clave }) {
  const p = PRUEBAS[clave];
  const valor = usePrueba(clave);
  return (
    <fieldset style={{ border: 0, margin: 0, padding: "8px 0 0" }}>
      <legend style={{ padding: 0, fontWeight: 700, fontSize: 12 }}>{p.titulo}</legend>
      {Object.entries(p.ops).map(([v, texto]) => (
        <label key={v} style={{ display: "flex", gap: 6, alignItems: "center", padding: "3px 0", cursor: "pointer" }}>
          <input
            type="radio"
            name={`prueba-${clave}`}
            checked={valor === v}
            onChange={() => {
              elegirPrueba(clave, v);
              try {
                const g = JSON.parse(localStorage.getItem(CLAVE) || "{}");
                localStorage.setItem(CLAVE, JSON.stringify({ ...g, [clave]: v }));
              } catch {}
            }}
          />
          {texto}
          {v === p.def ? <small style={{ opacity: 0.6 }}>(por defecto)</small> : null}
        </label>
      ))}
    </fieldset>
  );
}

export default function PruebasPanel() {
  const [abierto, setAbierto] = useState(false);
  const [oculto, setOculto] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setOculto(q.get("panel") === "0");
    let guardadas = {};
    try {
      guardadas = JSON.parse(localStorage.getItem(CLAVE) || "{}");
    } catch {}
    const porUrl = Object.fromEntries(
      (q.get("p") || "")
        .split(",")
        .map((par) => par.split(":"))
        .filter((par) => par.length === 2),
    );
    Object.entries({ ...guardadas, ...porUrl }).forEach(([k, v]) => elegirPrueba(k, v));
  }, []);

  if (oculto) return null;

  return (
    <div
      style={{
        position: "fixed",
        left: 8,
        bottom: 96,
        zIndex: 99999,
        font: "12px/1.3 system-ui, sans-serif",
        color: "#111",
      }}
    >
      {abierto && (
        <div
          role="group"
          aria-label="Pruebas de diseño (solo localhost)"
          style={{
            width: 250,
            maxHeight: "70vh",
            overflow: "auto",
            marginBottom: 6,
            padding: "10px 12px 12px",
            background: "#fff",
            border: "2px solid #111",
            borderRadius: 10,
            boxShadow: "0 12px 30px rgba(0,0,0,.35)",
          }}
        >
          <strong>Pruebas de diseño</strong>
          <div style={{ opacity: 0.7 }}>Solo se ve en localhost.</div>
          {Object.keys(PRUEBAS).map((k) => (
            <Fila key={k} clave={k} />
          ))}
          <button
            type="button"
            style={{ marginTop: 10, padding: "4px 8px", border: "1px solid #111", borderRadius: 6, background: "#f3f3f3", color: "#111", font: "inherit", cursor: "pointer" }}
            onClick={() => {
              try {
                localStorage.removeItem(CLAVE);
              } catch {}
              Object.entries(PRUEBAS).forEach(([k, p]) => elegirPrueba(k, p.def));
            }}
          >
            Volver a lo por defecto
          </button>
        </div>
      )}
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => setAbierto((a) => !a)}
        style={{
          padding: "6px 10px",
          background: "#111",
          color: "#fff",
          border: "2px solid #fff",
          borderRadius: 999,
          fontWeight: 700,
          cursor: "pointer",
          boxShadow: "0 6px 16px rgba(0,0,0,.4)",
        }}
      >
        {abierto ? "Cerrar pruebas" : "Pruebas"}
      </button>
    </div>
  );
}
