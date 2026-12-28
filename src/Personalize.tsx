import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Utensils,
  Bus,
  ReceiptText,
  Heart,
  Shapes,
  ShoppingBag,
  House,
  PawPrint,
  Plane,
  Stethoscope,
  GraduationCap,
  Dumbbell,
  Coffee,
  Car,
  BriefcaseBusiness,
  Star,
  Copy,
  ChevronRight,
  Plus,
  SlidersHorizontal,
  Search,
  Tags,
  CloudDownload,
  Check,
} from "lucide-react";
import { Back, useSave } from "./Accounts";
import { savePreferences } from "./db";
import { displayDate, today, money, kinds, type Data } from "./model";
import {
  labels,
  categoryFor,
  colors,
  emptyFilters,
  filterRows,
  categories,
  initialPreferences,
  backupDue,
  type Category,
  type Filters,
} from "./personal";
import "./personal.css";
type Props = { d: Data };
const icons = [
  Utensils,
  Bus,
  ReceiptText,
  Heart,
  Shapes,
  ShoppingBag,
  House,
  PawPrint,
  Plane,
  Stethoscope,
  GraduationCap,
  Dumbbell,
  Coffee,
  Car,
  BriefcaseBusiness,
];
const iconNames = [
  "Comida",
  "Bus",
  "Recibo",
  "Corazón",
  "Formas",
  "Compras",
  "Casa",
  "Mascotas",
  "Viaje",
  "Salud",
  "Estudios",
  "Deporte",
  "Café",
  "Auto",
  "Trabajo",
];
const colorNames = [
  "Celeste",
  "Verde",
  "Amarillo",
  "Rosa",
  "Lila",
  "Turquesa",
  "Fucsia",
  "Naranja",
];
export function CategoryButtons({
  d,
  category,
  setCat,
}: Props & { category: string; setCat: (value: string) => void }) {
  return (
    <fieldset className="choices">
      <legend>Categoría</legend>
      <div>
        {labels(d)
          .filter((c) => c.active || c.id === category)
          .map((c) => (
            <button
              type="button"
              key={c.id}
              aria-pressed={category === c.id}
              onClick={() => setCat(c.id)}
            >
              <Badge c={c} />
              <span>
                {c.name}
                {!c.active ? " (archivada)" : ""}
              </span>
            </button>
          ))}
      </div>
    </fieldset>
  );
}
export function CategoryOptions({
  d,
  selected,
  all = false,
}: Props & { selected?: string; all?: boolean }) {
  return labels(d)
    .filter((c) => all || c.active || c.id === selected)
    .map((c) => (
      <option key={c.id} value={c.id}>
        {c.name}
        {!c.active ? " (archivada)" : ""}
      </option>
    ));
}
export function Badge({ c }: { c: Category }) {
  const Icon = icons[c.icon];
  return (
    <span
      className="icon"
      style={{ color: c.color, background: c.color + "18" }}
    >
      <Icon size={20} />
    </span>
  );
}
export function Categories({ d }: Props) {
  const p = d.preferences ?? initialPreferences(today());
  const [item, edit] = useState<Category>();
  const save = useSave();
  function submit(c: Category) {
    const list = c.id
      ? p.labels.map((x) => (x.id === c.id ? c : x))
      : [...p.labels, { ...c, id: crypto.randomUUID() }];
    save(async () => {
      await savePreferences(d, { ...p, labels: list });
      edit(undefined);
      window.scrollTo(0, 0);
    });
  }
  if (item)
    return (
      <>
        <Back
          title={item.id ? "Editar categoría" : "Nueva categoría"}
          to="/ajustes"
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit({ ...item, name: item.name.trim() });
          }}
        >
          <div className="categoryPreview panel">
            <Badge c={item} />
            <b>{item.name || "Tu categoría"}</b>
          </div>
          <label>
            Nombre de la categoría
            <input
              required
              maxLength={30}
              placeholder="Ej. Mascotas"
              value={item.name}
              onChange={(e) => edit({ ...item, name: e.target.value })}
            />
          </label>
          <h2>Color</h2>
          <div className="palette">
            {colors.map((color, i) => (
              <button
                key={color}
                type="button"
                aria-label={colorNames[i]}
                aria-pressed={item.color === color}
                onClick={() => edit({ ...item, color })}
              >
                <span style={{ background: color }}>
                  {item.color === color && <Check size={17} />}
                </span>
              </button>
            ))}
          </div>
          <h2>Icono</h2>
          <div className="iconPicker">
            {icons.map((Icon, i) => (
              <button
                key={i}
                type="button"
                aria-label={"Icono " + iconNames[i]}
                aria-pressed={item.icon === i}
                style={{ color: item.icon === i ? item.color : undefined }}
                onClick={() => edit({ ...item, icon: i })}
              >
                <Icon size={21} />
              </button>
            ))}
          </div>
          <button className="primary" disabled={!item.name.trim()}>
            Guardar categoría
          </button>
          <button
            type="button"
            className="text wide"
            onClick={() => edit(undefined)}
          >
            Cancelar
          </button>
          {item.id && !categories.includes(item.id) && (
            <button
              type="button"
              className="text wide"
              onClick={() =>
                submit({
                  ...p.labels.find((c) => c.id === item.id)!,
                  active: !item.active,
                })
              }
            >
              {item.active ? "Archivar categoría" : "Reactivar categoría"}
            </button>
          )}
        </form>
      </>
    );
  return (
    <>
      <Back title="Categorías" to="/ajustes" />
      <button
        className="primary"
        onClick={() =>
          edit({ id: "", name: "", icon: 5, color: colors[0], active: true })
        }
      >
        <Plus size={18} />
        Nueva categoría
      </button>
      <p>
        Los cambios se aplican también al historial. Puedes archivar las
        categorías que crees.
      </p>
      {p.labels.map((c) => (
        <button
          className="categoryPreview panel wide"
          key={c.id}
          onClick={() => {
            edit(c);
            window.scrollTo(0, 0);
          }}
        >
          <Badge c={c} />
          <span>
            {c.name}
            {!c.active && <small>Archivada</small>}
          </span>
          <ChevronRight size={17} />
        </button>
      ))}
    </>
  );
}
export function CategoryLink() {
  return (
    <Link to="/categorias" className="categoryPreview panel">
      <span className="icon">
        <Tags size={20} />
      </span>
      Categorías
      <ChevronRight size={17} />
    </Link>
  );
}
export function ExtraFields({
  description,
  setDescription,
  favorite,
  toggle,
  copy,
}: {
  description: string;
  setDescription: (v: string) => void;
  favorite: boolean;
  toggle: (v: boolean) => void;
  copy?: string;
}) {
  return (
    <>
      <label>
        Descripción (opcional)
        <input
          aria-label="Descripción"
          maxLength={120}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Comercio, producto o motivo"
        />
      </label>
      <div className="extraActions">
        <button
          type="button"
          aria-pressed={favorite}
          onClick={() => toggle(!favorite)}
        >
          <Star size={18} fill={favorite ? "currentColor" : "none"} />
          Favorito
        </button>
        {copy && (
          <Link to={copy}>
            <Copy size={17} />
            Duplicar
          </Link>
        )}
      </div>
    </>
  );
}
export function QuickAdd({ d }: Props) {
  const favorites = filterRows(d, { ...emptyFilters, favorites: true });
  if (!favorites.length) return null;
  return (
    <section className="quickAdd">
      <h3>Favoritos</h3>
      <div>
        {favorites.map((m) => (
          <Link
            className="panel"
            key={m.id}
            to={
              m.kind === "Compra" || m.kind === "Saldo inicial"
                ? "/tarjeta/duplicar/" + m.id
                : "/duplicar/" + m.id
            }
          >
            <Star size={15} fill="currentColor" />
            <div>
              <span>
                {m.description ||
                  m.label ||
                  categoryFor(d, m.category)?.name ||
                  m.kind}
              </span>
              <small>
                {m.kind} · {money(m.amount)}
              </small>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
export function FiltersPanel({
  d,
  f,
  set,
  count,
}: Props & { f: Filters; set: (v: Filters) => void; count: number }) {
  const [open, show] = useState(false);
  const field = (k: keyof Filters, v: string) => set({ ...f, [k]: v });
  const active = Object.entries(f).filter(
    ([k, v]) => k !== "query" && !!v,
  ).length;
  function date(label: string, k: "from" | "until") {
    return (
      <label>
        {label}
        <span className="date">
          {displayDate(f[k]) || "Sin límite"}
          <input
            type="date"
            aria-label={label}
            value={f[k]}
            onChange={(e) => field(k, e.target.value)}
          />
        </span>
      </label>
    );
  }
  function amount(label: string, k: "min" | "max") {
    return (
      <label>
        {label}
        <input
          inputMode="numeric"
          placeholder="Sin límite"
          value={f[k] ? money(+f[k]) : ""}
          onChange={(e) =>
            field(k, e.target.value.replace(/\D/g, "").slice(0, 15))
          }
        />
      </label>
    );
  }
  return (
    <section className="filters">
      <div className="searchBox">
        <Search size={18} />
        <input
          type="search"
          aria-label="Buscar movimientos"
          placeholder="Buscar por nombre o monto"
          value={f.query}
          onChange={(e) => field("query", e.target.value)}
        />
      </div>
      <div className="extraActions">
        <button aria-expanded={open} onClick={() => show(!open)}>
          <SlidersHorizontal size={16} />
          Filtros{active ? " (" + active + ")" : ""}
        </button>
        <button
          aria-pressed={f.favorites}
          onClick={() => set({ ...f, favorites: !f.favorites })}
        >
          <Star size={16} fill={f.favorites ? "currentColor" : "none"} />
          Favoritos
        </button>
      </div>
      {open && (
        <div className="panel filterGrid">
          <label>
            Tipo
            <select
              value={f.kind}
              onChange={(e) => field("kind", e.target.value)}
            >
              <option value="">Todos</option>
              {[...kinds, "Compra", "Pago", "Préstamo", "Saldo inicial"].map(
                (k) => (
                  <option key={k} value={k}>
                    {k === "Compra"
                      ? "Compra con tarjeta"
                      : k === "Pago"
                        ? "Pago de tarjeta"
                        : k}
                  </option>
                ),
              )}
            </select>
          </label>
          <label>
            Categoría
            <select
              value={f.category}
              onChange={(e) => field("category", e.target.value)}
            >
              <option value="">Todas</option>
              <CategoryOptions d={d} all />
            </select>
          </label>
          <label className="full">
            Lugar
            <select
              value={f.place}
              onChange={(e) => field("place", e.target.value)}
            >
              <option value="">Todos</option>
              {d.places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value=":credit">Tarjeta de crédito</option>
            </select>
          </label>
          {date("Desde", "from")}
          {date("Hasta", "until")}
          {amount("Monto mínimo", "min")}
          {amount("Monto máximo", "max")}
          {((f.from && f.until && f.from > f.until) ||
            (f.min && f.max && +f.min > +f.max)) && (
            <small className="full late">Revisa el orden del rango.</small>
          )}
          <button className="primary full" onClick={() => show(false)}>
            Ver resultados ({count})
          </button>
        </div>
      )}
      {(active > 0 || f.query) && (
        <div className="spread">
          <small>
            {count} {count === 1 ? "movimiento" : "movimientos"}
          </small>
          <button className="text" onClick={() => set(emptyFilters)}>
            Limpiar todo
          </button>
        </div>
      )}
    </section>
  );
}
export function BackupNotice({
  d,
  settings = false,
}: Props & { settings?: boolean }) {
  const save = useSave();
  const p = d.preferences ?? initialPreferences(today());
  const due = backupDue(p, today());
  if (settings)
    return (
      <div className="backupStatus">
        <small>
          {p.lastExport
            ? "Última exportación · " + displayDate(p.lastExport)
            : "Sin exportaciones registradas desde la actualización."}
        </small>
        <label>
          <input
            type="checkbox"
            checked={p.weekly}
            onChange={(e) => {
              const weekly = e.target.checked;
              save(() => savePreferences(d, { ...p, weekly }));
            }}
          />
          Recordarme cada 7 días en Inicio
        </label>
      </div>
    );
  if (!due) return null;
  return (
    <Link className="backupNotice panel" to="/ajustes?respaldo">
      <CloudDownload size={20} />
      <span>
        Exportar respaldo
        <small>
          {p.lastExport
            ? "Última exportación · " + displayDate(p.lastExport)
            : "Guarda una copia de tus datos"}
        </small>
      </span>
      <ChevronRight size={16} />
    </Link>
  );
}
