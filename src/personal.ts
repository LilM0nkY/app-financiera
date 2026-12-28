import { paymentLabel, placeKey } from "./payments";
import type { Data, Entry } from "./model";
import { historyRows, type HistoryItem } from "./credit";
import { linked } from "./bills";

export type Extras = { description?: string; favorite?: boolean };
export type Category = {
  id: string;
  name: string;
  color: string;
  icon: number;
  active: boolean;
};
export type Preferences = {
  labels: Category[];
  started: string;
  lastExport: string;
  weekly: boolean;
};
export const colors = [
  "#7dd3fc",
  "#86efac",
  "#fcd68a",
  "#fda4af",
  "#c4b5fd",
  "#5eead4",
  "#f9a8d4",
  "#fdba74",
];
export const categories = [
  "Comida",
  "Transporte",
  "Cuentas",
  "Gustos",
  "Otros",
];
export const defaults: Category[] = categories.map((name, i) => ({
  id: name,
  name,
  active: true,
  icon: i,
  color: colors[[2, 0, 4, 3, 5][i]],
}));
export const initialPreferences = (day: string): Preferences => ({
  labels: defaults,
  started: day,
  lastExport: "",
  weekly: true,
});
export const labels = (d: Data) => d.preferences?.labels ?? defaults;
export const categoryFor = (d: Data, key?: string) =>
  labels(d).find((c) => c.id === key);
export const normalize = (s: string) =>
  s
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ");
export function validatePreferences(p: Preferences) {
  const date = (s: string) =>
    typeof s === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s);
  if (
    !p ||
    Object.keys(p).length !== 4 ||
    !Array.isArray(p.labels) ||
    !date(p.started) ||
    !(p.lastExport === "" || date(p.lastExport)) ||
    typeof p.weekly !== "boolean"
  )
    throw Error("Preferencias inválidas.");
  const ids = new Set<string>(),
    names = new Set<string>();
  for (const c of p.labels) {
    if (
      Object.keys(c).length !== 5 ||
      typeof c.id !== "string" ||
      !/^[-\w]{1,80}$/.test(c.id) ||
      ids.has(c.id) ||
      typeof c.name !== "string" ||
      !normalize(c.name) ||
      c.name.length > 30 ||
      !colors.includes(c.color) ||
      !Number.isInteger(c.icon) ||
      c.icon < 0 ||
      c.icon >= 15 ||
      typeof c.active !== "boolean"
    )
      throw Error("Revisa el nombre, el color y el icono de la categoría.");
    if (names.has(normalize(c.name)))
      throw Error("Ya existe una categoría con ese nombre.");
    ids.add(c.id);
    names.add(normalize(c.name));
  }
  if (!categories.every((id) => p.labels.some((c) => c.id === id && c.active)))
    throw Error("Faltan categorías básicas.");
}
export function validExtras(item: Extras) {
  return (
    (item.description === undefined ||
      (typeof item.description === "string" &&
        item.description.length <= 120)) &&
    (item.favorite === undefined || typeof item.favorite === "boolean")
  );
}
export function backupDue(p: Preferences, day: string) {
  return (
    p.weekly &&
    Date.parse(day) - Date.parse(p.lastExport || p.started) >= 7 * 86400000
  );
}
export const protectedEntry = (d: Data, id: string) =>
  !!linked(d, id) || !!d.goals?.some((g) => g.expense === id);
export function draft(d: Data, id: string, day: string) {
  const e = d.entries.find((m) => m.id === id);
  if (!e || protectedEntry(d, id)) return;
  return {
    ...e,
    id: "",
    created: 0,
    date: day,
    favorite: false,
  } satisfies Entry;
}
export const emptyFilters = {
  query: "",
  kind: "",
  category: "",
  place: "",
  from: "",
  until: "",
  min: "",
  max: "",
  favorites: false,
};
export type Filters = typeof emptyFilters;
export function filterRows(d: Data, f: Filters) {
  const names = new Map(d.places.map((p) => [p.id, p.name]));
  const titles = new Map<string, string>();
  for (const b of d.bills)
    for (const x of Object.values(b.periods))
      if (x.payment) titles.set(x.payment, b.name);
  for (const g of d.goals ?? []) if (g.expense) titles.set(g.expense, g.name);
  const query = normalize(f.query);
  const amountQuery = /^\$?[\d. ]+$/.test(query)
    ? query.replace(/\D/g, "")
    : "";
  return historyRows(d)
    .filter((m: HistoryItem) => {
      if (
        (f.favorites && !m.favorite) ||
        (f.kind && f.kind !== m.kind) ||
        (f.category && m.category !== f.category)
      )
        return false;
      if (
        f.place &&
        (f.place === ":credit"
          ? m.kind !== "Compra" &&
            m.kind !== "Saldo inicial" &&
            !m.parts?.some((p) => !p.key.startsWith("place:"))
          : m.place !== f.place &&
            m.to !== f.place &&
            !m.parts?.some((p) => p.key === placeKey(f.place)))
      )
        return false;
      if (
        (f.from && m.date < f.from) ||
        (f.until && m.date > f.until) ||
        (f.min && Math.abs(m.amount) < +f.min) ||
        (f.max && Math.abs(m.amount) > +f.max)
      )
        return false;
      if (
        !query ||
        (amountQuery && String(Math.abs(m.amount)).includes(amountQuery))
      )
        return true;
      const text = normalize(
        [
          m.kind,
          m.label,
          m.cardLabel,
          m.description,
          titles.get(m.id),
          categoryFor(d, m.category)?.name,
          names.get(m.place),
          m.parts ? paymentLabel(d, m.parts) : "",
          names.get(m.to ?? ""),
          m.kind === "Compra" ? "tarjeta crédito" : "",
          m.date.split("-").reverse().join("-"),
        ].join(" "),
      );
      return query.split(" ").every((term) => text.includes(term));
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
}
