import Link from "next/link";
import { Beer, Candy, CupSoda, Pizza, ShoppingBag, Smartphone } from "lucide-react";
import { BentoPhotoCard } from "./PhotoCard";
import { productIcon } from "../lib/productIcon";
import { MENU_CATEGORIES } from "../lib/cantinaMenu";
import CantinaFx, { PrecioTiza } from "./CantinaFx";

// Los mismos íconos de categoría que la carta (/menu).
const CATEGORY_ICONS = {
  buffet: Pizza,
  "bebidas-sin": CupSoda,
  "bebidas-con": Beer,
  kiosco: Candy,
  accesorios: ShoppingBag,
};

/** Destacados agrupados por categoría, en el orden de la carta. */
function byCategory(items) {
  return MENU_CATEGORIES.filter((c) => c.id !== "all")
    .map((c) => ({ ...c, items: items.filter((it) => it.category === c.id) }))
    .filter((g) => g.items.length > 0);
}

/** `featured`: los destacados de la carta, ya recortados para el inicio. */
export default function HomeCantinaTeaser({ photos, featured }) {
  const groups = byCategory(featured);
  // Orden de cada renglón de la pizarra (rótulos y productos), para que se
  // "escriban" de a uno (ver CantinaFx).
  let renglon = 0;

  return (
    <section
      id="cantina"
      className="section-bento"
      style={{ background: "var(--bg-surface)" }}
    >
      <CantinaFx />
      <div className="container">
        <div className="section-header-row" style={{ alignItems: "center" }}>
          <div>
            <span
              className="badge-linear badge-amber"
              style={{ marginBottom: 6 }}
            >
              Gastronomía y encuentro
            </span>
            <h2 className="section-title">Cantina propia y tercer tiempo</h2>
            <p className="section-desc">
              Pizzas artesanales al horno, empanadas, cervezas frías y el mejor
              ambiente para seguir jugando afuera de la pista.
            </p>
          </div>
        </div>

        <div className={`cantina-grid${groups.length ? "" : " sin-pizarra"}`}>
          {/* En el celu las dos fotos van en una tira que se desliza de
              costado (se asoma la segunda); en la compu, apiladas al lado
              de la pizarra. */}
          <div
            className="cantina-photos"
            role="region"
            aria-label="Fotos de la cantina"
            tabIndex={0}
          >
            <BentoPhotoCard
              src={photos["cantina-tercer-tiempo"].src}
              alt={photos["cantina-tercer-tiempo"].alt}
              caption="Cantina Muzzaga · tercer tiempo con vista a las canchas"
              badge="Tercer tiempo"
              badgeClassName="badge-amber"
              title="Cervezas heladas y vista a las dos canchas"
            >
              Disfrutá una Patagonia, Heineken o Corona bien fría comentando los
              mejores puntos del partido con tus amigos.
            </BentoPhotoCard>

            <BentoPhotoCard
              src={photos["cantina-cocina"].src}
              alt={photos["cantina-cocina"].alt}
              caption="Cantina Muzzaga · empanadas y fútbol en la pantalla"
              badge="Cocina propia"
              badgeClassName="badge-emerald"
              title="Empanadas y el partido en la pantalla"
            >
              Muzzas bien cargadas, tostados en pan de miga y opciones sin TACC
              listas para cuando termines de jugar.
            </BentoPhotoCard>
          </div>

          {/* PRODUCTOS DESTACADOS CON PRECIO — pizarra de bar con marco de
              madera, agrupados por categoría como en la carta. Nombres y
              precios vienen de la carta que carga el club. */}
          {groups.length > 0 && (
            <div className="menu-board tc-pizarra">
              {/* PRUEBA "pizarra" (lib/pruebas.js): adornos de la pizarra de
                  bar. Son decorativos y solo se muestran con esa variante
                  (app/secciones/pruebas.css); con la actual no ocupan lugar. */}
              <span className="pz-deco" aria-hidden="true">
                {/* Filtro de tiza para el título (borde irregular y grano). */}
                <svg className="pz-defs" width="0" height="0" focusable="false">
                  <filter id="pz-tiza" x="-4%" y="-12%" width="108%" height="124%">
                    <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="4" result="n" />
                    <feDisplacementMap in="SourceGraphic" in2="n" scale="1.7" xChannelSelector="R" yChannelSelector="G" result="d" />
                    <feTurbulence type="fractalNoise" baseFrequency="1.5" numOctaves="1" seed="9" result="g" />
                    <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.15 1.5" result="m" />
                    <feComposite in="d" in2="m" operator="in" />
                  </filter>
                </svg>
                {/* El clavo y la soga de la que cuelga. */}
                <svg className="pz-soga" viewBox="0 0 400 56" preserveAspectRatio="none" focusable="false">
                  <path d="M26 56 200 9 374 56" />
                  <path className="pz-soga-luz" d="M26 56 200 9 374 56" />
                </svg>
                <i className="pz-clavo" />
                {/* La repisa con las tizas y el borrador. */}
                <span className="pz-repisa">
                  <i className="pz-borrador" />
                  <i className="pz-tizita pz-tizita-a" />
                  <i className="pz-tizita pz-tizita-b" />
                </span>
                {/* Polvo de tiza que cae mientras se escribe. */}
                <span className="pz-polvo">
                  <i /><i /><i /><i /><i /><i />
                </span>
              </span>
              <div className="menu-board-head">
                {/* Raya de tiza hecha a mano (reemplaza la línea punteada). */}
                <svg className="pz-raya" viewBox="0 0 600 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <path pathLength="1" d="M2 6C60 3 96 8 150 5s118-2 170 1 96 2 140-1 92 0 136 2" />
                  <path pathLength="1" d="M8 8.5c70-2 140 1 210-.5s150 1 220 0 110-1 156 .5" />
                </svg>
                <span className="menu-board-title">
                  <span className="tc-pizarra-pelota" aria-hidden="true" />
                  Lo más pedido
                  {/* La pinta se llena cuando se escribe la pizarra. */}
                  <span className="cf-pinta" aria-hidden="true">
                    <span className="cf-pinta-vaso">
                      <i className="cf-pinta-birra" />
                      <i className="cf-pinta-espuma" />
                      <i className="cf-burbuja" />
                      <i className="cf-burbuja" />
                      <i className="cf-burbuja" />
                    </span>
                  </span>
                </span>
                <span className="menu-board-note">Precios actualizados</span>
              </div>

              {groups.map((g) => {
                const Icon = CATEGORY_ICONS[g.id];
                return (
                  <div key={g.id} className="tc-pizarra-grupo">
                    <h3
                      className="tc-pizarra-cat"
                      style={{ "--cf-i": renglon++ }}
                    >
                      {Icon && <Icon size={15} strokeWidth={2.25} aria-hidden="true" />}
                      {g.label}
                    </h3>
                    <ul className="menu-board-list">
                      {g.items.map((item) => {
                        const orden = renglon++;
                        return (
                        <li
                          key={item.id}
                          className="menu-board-item"
                          style={{ "--cf-i": orden }}
                        >
                          <span className="tc-pizarra-icono" aria-hidden="true">
                            {productIcon(item.name, item.category)}
                          </span>
                          <span className="menu-board-name">
                            {item.name}
                            {item.tag && <span className="menu-board-tag">{item.tag}</span>}
                          </span>
                          <span className="menu-board-dots" aria-hidden="true" />
                          <PrecioTiza value={item.price} orden={orden} />
                        </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}

              {/* La carta acepta el QR de cada mesa o cancha (?mesa=…): el
                  pedido sale con esa entrega ya puesta. */}
              <div className="tc-pizarra-pie">
                <svg className="pz-raya" viewBox="0 0 600 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <path pathLength="1" d="M3 5c50 3 110-2 168 0s120 3 176 0 100-3 150 0 70 1 100 0" />
                </svg>
                <p className="tc-pizarra-qr">
                  <Smartphone size={22} strokeWidth={2} aria-hidden="true" />
                  <span>
                    <strong>¿Ya estás en el club?</strong> Hacé tu pedido
                    desde el celu con la carta online.
                  </span>
                </p>
                <Link href="/menu" className="tc-pizarra-cta">
                  Ver la carta completa <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          )}
        </div>

        {groups.length === 0 && (
          <div className="section-more">
            <Link href="/menu" className="section-more-link">
              Ver la carta completa <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
