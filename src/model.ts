import { validateParts, type Part } from "./payments";
import { validateClosings, type Closing } from "./statistics";
import { validateBills, type Bill } from "./bills";
import { validateCredit, payments, type Card } from "./credit";
import { cards, loanMoves, validateDebts, type Debts } from "./debts";
import { validateGoals, type Goal } from "./savings";
import { validatePlan, type Plan } from "./planning";
export const kinds = ["Gasto", "Ingreso", "Traspaso", "Ajuste"] as const;
import {
  labels,
  validatePreferences,
  validExtras,
  type Preferences,
  type Extras,
  protectedEntry,
} from "./personal";
export { categories } from "./personal";
export type Place = { id: string; name: string; active: boolean };
export type Entry = Extras & {
  parts?: Part[];
  id: string;
  kind: (typeof kinds)[number];
  amount: number;
  date: string;
  place: string;
  to?: string;
  category?: string;
  created: number;
};
export type Data = {
  places: Place[];
  entries: Entry[];
  bills: Bill[];
  card?: Card | null;
  goals?: Goal[];
  preferences?: Preferences;
  plan?: Plan;
  debts?: Debts;
  closings?: Closing[];
};
export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
export const displayDate = (s: string) => s.split("-").reverse().join("-");
export const money = (n: number) =>
  (n < 0 ? "−" : "") + "$" + Math.abs(n).toLocaleString("es-CL");
export function balances(d: Data) {
  const { places, entries } = d;
  const byPlace = new Map(places.map((p) => [p.id, 0]));
  function add(id: string, n: number) {
    const next = byPlace.get(id)! + n;
    if (!Number.isSafeInteger(next))
      throw Error("Hay un saldo fuera de rango.");
    byPlace.set(id, next);
  }
  for (const m of entries) {
    if (m.parts) {
      for (const part of m.parts)
        if (part.key.startsWith("place:")) add(part.key.slice(6), -part.amount);
      continue;
    }
    add(m.place, ["Gasto", "Traspaso"].includes(m.kind) ? -m.amount : m.amount);
    if (m.kind === "Traspaso") add(m.to!, m.amount);
  }
  for (const card of cards(d))
    for (const a of Object.values(card.changes))
      for (const p of payments(a)) add(p.place, -p.amount);
  for (const l of d.debts?.loans ?? [])
    for (const m of loanMoves(l)) add(m.place, m.amount);
  const total = [...byPlace.values()].reduce((a, b) => a + b, 0);
  if (!Number.isSafeInteger(total)) throw Error("Total fuera de rango.");
  return { total, byPlace };
}
export function available(
  total: number,
  savings = 0,
  bills: { pending: number; reserved: number; due: boolean }[] = [],
) {
  return bills.reduce(
    (sum, b) =>
      sum - b.reserved - (b.due ? Math.max(0, b.pending - b.reserved) : 0),
    total - savings,
  );
}
export function validate(data: Data) {
  function check(ok: unknown, msg = "El respaldo contiene datos inválidos.") {
    if (!ok) throw Error(msg);
  }
  const { places, entries } = data;
  check(Array.isArray(places) && Array.isArray(entries));
  if (data.preferences !== undefined) validatePreferences(data.preferences);
  const categories = labels(data).map((c) => c.id);
  const ids = new Set<string>(),
    names = new Set<string>();
  function unique(id: string) {
    check(typeof id === "string" && /^[\w-]{1,80}$/.test(id) && !ids.has(id));
    ids.add(id);
  }
  for (const p of places) {
    unique(p.id);
    check(
      typeof p.active === "boolean" &&
        typeof p.name === "string" &&
        p.name.trim() &&
        p.name.length <= 30 &&
        Object.keys(p).length === 3,
    );
    const name = p.name.trim().toLowerCase();
    check(!names.has(name), "Hay dos lugares con el mismo nombre.");
    names.add(name);
  }
  check(
    places.some((p) => p.active),
    "Debe quedar un lugar activo.",
  );
  const locations = new Set(ids);
  for (const m of entries) {
    unique(m.id);
    check(validExtras(m));
    check(
      kinds.includes(m.kind) &&
        (locations.has(m.place) ||
          (Array.isArray(m.parts) && m.place === "")) &&
        Number.isSafeInteger(m.created) &&
        m.created >= 0,
    );
    check(
      Object.keys(m).every((k) =>
        [
          "id",
          "kind",
          "date",
          "amount",
          "place",
          "parts",
          "created",
          "to",
          "category",
          "description",
          "favorite",
        ].includes(k),
      ),
    );
    check(
      Number.isSafeInteger(m.amount) &&
        m.amount !== 0 &&
        (m.kind === "Ajuste" || m.amount > 0),
      "Revisa el monto. Debe ser un número entero distinto de cero.",
    );
    check(
      typeof m.date === "string" &&
        /^\d{4}-\d\d-\d\d$/.test(m.date) &&
        Number.isFinite(Date.parse(m.date)) &&
        new Date(m.date).toISOString().startsWith(m.date),
      "Fecha inválida.",
    );
    check(
      m.kind === "Traspaso"
        ? locations.has(m.to!) && m.to !== m.place
        : m.to === undefined,
      "Elige dos lugares distintos.",
    );
    check(
      m.kind === "Gasto" || (m.kind === "Ingreso" && m.category !== undefined)
        ? categories.includes(m.category!)
        : m.category === undefined,
    );
  }
  validateBills(data, unique);
  check(
    data.card == null ||
      (typeof data.card === "object" && data.card.id === undefined),
  );
  validateDebts(data, unique);
  validateCredit(data, unique, categories);
  validateGoals(data, unique);
  validateParts(data);
  validatePlan(data, unique);
  if (data.closings !== undefined) validateClosings(data.closings);
  check(entries.every((m) => !m.favorite || !protectedEntry(data, m.id)));
  const { byPlace } = balances(data);
  check(
    places.every((p) => p.active || byPlace.get(p.id) === 0),
    "Un lugar archivado debe tener saldo cero. Reactívalo en Ajustes.",
  );
  return data;
}
export function decode(raw: string): Data {
  const b = JSON.parse(raw);
  if (
    b?.app !== "mi-saldo" ||
    ![1, 2, 3, 4, 5, 6, 7, 8].includes(b.version) ||
    Object.keys(b).length !== b.version + 3 ||
    (b.version >= 3 && !("card" in b)) ||
    (b.version >= 4 && !Array.isArray(b.goals)) ||
    (b.version >= 5 && !b.preferences) ||
    (b.version >= 6 && !b.plan) ||
    (b.version >= 7 && !b.debts) ||
    (b.version === 8 && !Array.isArray(b.closings))
  )
    throw Error("Formato o versión incompatible.");
  return validate({
    places: b.places,
    entries: b.entries,
    bills: b.version === 1 ? [] : b.bills,
    ...(b.version >= 3 ? { card: b.card } : {}),
    ...(b.version >= 4 ? { goals: b.goals } : {}),
    ...(b.version >= 5 ? { preferences: b.preferences } : {}),
    ...(b.version >= 6 ? { plan: b.plan } : {}),
    ...(b.version >= 7 ? { debts: b.debts } : {}),
    ...(b.version === 8 ? { closings: b.closings } : {}),
  });
}
