import { expenseCards } from "./payments";
import type { Closing } from "./statistics";
import { initialPrivacy, retry, verifier, type Privacy } from "./protection";
import { defaults, validLayout, type Layout } from "./layout";
import {
  release,
  profileName,
  openingData,
  type Device,
  type Opening,
} from "./intro";
import Dexie, { type Table } from "dexie";
import { emptyDebts, type Debts, cards } from "./debts";
import { catchUp, emptyPlan, type Plan } from "./planning";
import { initialPreferences, type Preferences } from "./personal";
import { finish, type Goal } from "./savings";
import type { Card } from "./credit";
import { paymentFor, setPeriod, type Bill, type Due } from "./bills";
import {
  decode,
  validate,
  today,
  type Entry,
  type Place,
  type Data,
} from "./model";
const db = new Dexie("mi-saldo") as Dexie & {
  places: Table<Place, string>;
  entries: Table<Entry, string>;
  bills: Table<Bill, string>;
  cards: Table<Card, string>;
  goals: Table<Goal, string>;
  preferences: Table<Preferences, string>;
  plans: Table<Plan, string>;
  debts: Table<Debts, string>;
  closings: Table<Closing, string>;
  privacy: Table<Privacy, string>;
  layout: Table<Layout, string>;
  device: Table<Device, string>;
};
db.version(1).stores({ places: "id", entries: "id,date,place" });
db.version(2).stores({ bills: "id" });
db.version(3).stores({ cards: "" });
db.version(4).stores({ goals: "id" });
db.version(5)
  .stores({ preferences: "" })
  .upgrade(async (tx) => {
    await tx.table("preferences").put(initialPreferences(today()), "main");
  });
db.version(6).stores({ plans: "" });
db.version(7).stores({ debts: "" });
db.version(8).stores({ closings: "month" });
db.version(9).stores({ privacy: "" });
db.version(10).stores({ layout: "" });
// Existing installations keep their former greeting. New databases skip upgrade callbacks.
db.version(11)
  .stores({ device: "" })
  .upgrade(async (tx) => {
    await tx.table("device").put({ name: "Benji", seen: 10 }, "local");
  });
export const readDevice = async () => (await db.device.get("local")) ?? null;
export async function updateDevice(patch: Partial<Device>) {
  await db.transaction("rw", db.device, async () => {
    const device = await readDevice();
    if (!device) throw Error("Termina la bienvenida antes de continuar.");
    await db.device.put(
      { ...device, ...patch, name: profileName(patch.name ?? device.name) },
      "local",
    );
  });
}
export async function startDevice(name: string, items?: Opening[]) {
  await db.transaction("rw", db.tables, async () => {
    if (await readDevice())
      throw Error("Esta instalación ya está configurada.");
    if (items) {
      const before = await read();
      if (
        before.entries.length ||
        before.bills.length ||
        before.card ||
        before.goals.length ||
        before.plan.incomes.length
      )
        throw Error("Ya existen datos. Entra sin configurar para revisarlos.");
      const initial = openingData(items, today());
      validate({ ...before, ...initial });
      // Remove only unused default places on a fresh installation.
      await db.places.bulkDelete(
        before.places
          .filter((p) => !initial.places.some((x) => x.id === p.id))
          .map((p) => p.id),
      );
      await db.places.bulkPut(initial.places);
      await db.entries.bulkAdd(initial.entries);
    }
    await db.device.put({ name: profileName(name), seen: release }, "local");
  });
}
export const readLayout = async () => {
  const value = await db.layout.get("local");
  return value && validLayout(value) ? value : defaults;
};
export const saveLayout = (value: Layout) => {
  if (!validLayout(value)) throw Error("Revisa los accesos y las secciones.");
  return db.layout.put(value, "local");
};
export const readPrivacy = async () =>
  (await db.privacy.get("local")) ?? initialPrivacy;
export const hideOnOpen = (hide: boolean) =>
  db.transaction("rw", db.privacy, async () =>
    db.privacy.put({ ...(await readPrivacy()), hide }, "local"),
  );
export async function checkPin(p: Privacy, input: string, newPin?: string) {
  if (p.until > Date.now())
    throw Error(
      "Espera " +
        Math.ceil((p.until - Date.now()) / 1000) +
        " segundos para volver a intentar.",
    );
  const ok = !p.pin || (await verifier(input, p.pin.salt)).hash === p.pin.hash;
  const pin =
    ok && newPin !== undefined
      ? newPin
        ? await verifier(newPin)
        : undefined
      : p.pin;
  await db.transaction("rw", db.privacy, async () => {
    const current = await readPrivacy();
    if (current.pin?.hash !== p.pin?.hash || current.until > Date.now())
      throw Error("Vuelve a intentarlo.");
    await db.privacy.put({ ...retry(current, ok, Date.now()), pin }, "local");
  });
  if (!ok) throw Error("PIN incorrecto. Inténtalo de nuevo.");
  return pin?.hash;
}
export const saveClosing = (d: Data, c: Closing) =>
  change(d, () => db.closings.put(c));
export const removeClosing = (d: Data, month: string) =>
  change(d, () => db.closings.delete(month));
export const saveDebts = (d: Data, debts: Debts) =>
  change(d, () => db.debts.put(debts, "main"));
// The cursor and every resulting transaction commit together, even across two tabs.
async function writePlan(input: Plan, day: string) {
  const { plan, entries } = catchUp(input, day);
  await db.plans.put(plan, "main");
  if (entries.length) await db.entries.bulkAdd(entries);
}
export const savePlan = (d: Data, plan: Plan) =>
  change(d, () => writePlan(plan, today()));
export async function postIncomes(day: string) {
  await db.transaction("rw", db.tables, async () => {
    const plan = await db.plans.get("main");
    if (!plan) return;
    const result = catchUp(plan, day);
    if (!result.entries.length) return;
    await db.plans.put(result.plan, "main");
    await db.entries.bulkAdd(result.entries);
    validate(await read());
  });
}
export const savePreferences = (d: Data, p: Preferences) =>
  change(d, () => db.preferences.put(p, "main"));
export const saveGoal = (d: Data, g: Goal) => change(d, () => db.goals.put(g));
export const deleteGoal = (d: Data, g: Goal) =>
  change(d, async () => {
    if (g.expense) throw Error("Deshaz el gasto antes de borrar esta meta.");
    await db.goals.delete(g.id);
  });
export const finishGoal = (d: Data, g: Goal, place: string, category: string) =>
  change(d, async () => {
    const { entry, goal } = finish(g, place, category, today());
    await db.entries.add(entry);
    await db.goals.put(goal);
  });
export const reopenGoal = (d: Data, g: Goal) =>
  change(d, async () => {
    const { expense, ...active } = g;
    if (!expense) throw Error("Esta meta sigue activa.");
    await db.entries.delete(expense);
    await db.goals.put(active);
  });
export const saveCard = (d: Data, card: Card) =>
  card.id
    ? saveDebts(d, {
        loans: d.debts?.loans ?? [],
        cards: [
          ...(d.debts?.cards ?? []).filter((c) => c.id !== card.id),
          card,
        ],
      })
    : change(d, () => db.cards.put(card, "main"));
db.on("populate", async () => {
  await db.preferences.put(initialPreferences(today()), "main");
  return db.places
    .bulkAdd(
      ["Efectivo", "Cuenta", "Ahorro"].map((name, i) => ({
        id: "l" + i,
        name,
        active: true,
      })),
    )
    .then(() => {});
});
export const read = () =>
  db.transaction("r", db.tables, async () => ({
    places: await db.places.toArray(),
    entries: await db.entries.toArray(),
    bills: await db.bills.toArray(),
    card: (await db.cards.get("main")) ?? null,
    goals: await db.goals.toArray(),
    preferences: await db.preferences.get("main"),
    plan: (await db.plans.get("main")) ?? emptyPlan(),
    debts: (await db.debts.get("main")) ?? emptyDebts(),
    closings: await db.closings.toArray(),
  }));
export async function change(snapshot: Data, update: () => Promise<unknown>) {
  await db.transaction("rw", db.tables, async () => {
    if (JSON.stringify(snapshot) !== JSON.stringify(await read()))
      throw Error("Los datos cambiaron. Recarga antes de continuar.");
    await update();
    validate(await read());
  });
}
export const savePlace = (d: Data, p: Place) =>
  change(d, () => db.places.put(p));
async function syncExpenseCards(d: Data, id: string, entry?: Entry) {
  const updated = expenseCards(d, id, entry);
  const [main, ...others] = updated;
  if (main && main !== d.card) await db.cards.put(main, "main");
  if (others.some((card, i) => card !== d.debts?.cards[i]))
    await db.debts.put({ ...d.debts!, cards: others }, "main");
}
export const saveEntry = (d: Data, m: Entry, plannedId?: string) =>
  change(d, async () => {
    if (plannedId) {
      const plan = d.plan;
      if (
        m.kind !== "Gasto" ||
        !plan?.expenses?.some((e) => e.id === plannedId)
      )
        throw Error("El gasto previsto ya no está disponible.");
      await db.plans.put(
        { ...plan, expenses: plan.expenses.filter((e) => e.id !== plannedId) },
        "main",
      );
    }
    await syncExpenseCards(d, m.id, m);
    await db.entries.put(m);
    if (
      m.place &&
      (m.kind === "Gasto" || m.kind === "Ingreso") &&
      !d.entries.some((e) => e.id === m.id)
    )
      await db.device.update("local", { lastPlace: m.place });
  });
export const removeEntry = (d: Data, m: Entry) =>
  change(d, async () => {
    await syncExpenseCards(d, m.id);
    await db.entries.delete(m.id);
  });
export const saveBill = (d: Data, b: Bill) => change(d, () => db.bills.put(b));
export const deleteBill = (d: Data, b: Bill) =>
  change(d, async () => {
    if (Object.values(b.periods).some((p) => p.payment))
      throw Error("Hay pagos vinculados.");
    await db.bills.delete(b.id);
  });
export const pay = (d: Data, row: Due, place: string, date: string) =>
  change(d, async () => {
    const { bill, entry } = paymentFor(row, place, date);
    await db.entries.add(entry);
    await db.bills.put(bill);
    await db.device.update("local", { lastPlace: place });
  });
export const undo = (d: Data, row: Due) =>
  change(d, async () => {
    if (!row.payment) throw Error("No se encontró el pago.");
    await db.entries.delete(row.payment);
    await db.bills.put(
      setPeriod(row, { amount: row.amount, reserved: row.reserved }),
    );
  });
export async function restore(d: Data, raw: string) {
  let next: Data;
  try {
    next = decode(raw);
  } catch {
    throw Error(
      "Archivo inválido o versión incompatible. Se conservaron tus datos.",
    );
  }
  if (
    !confirm(
      `Lugares (${next.places.length}) · Movimientos (${next.entries.length}) · Cuentas (${next.bills.length}) · Tarjetas (${cards(next).length}) · Préstamos (${next.debts?.loans.length ?? 0}) · Cierres (${next.closings?.length ?? 0}) · Metas (${next.goals?.length ?? 0}) · Gastos previstos (${next.plan?.expenses?.length ?? 0}) · Presupuestos (${next.plan?.budgets.length ?? 0}) · Ingresos recurrentes (${next.plan?.incomes.length ?? 0})\nEste respaldo reemplazará todos tus datos actuales. Se registrarán los ingresos programados pendientes hasta hoy. ¿Continuar?`,
    )
  )
    return;
  await change(d, async () => {
    await db.device.update("local", { lastPlace: undefined });
    await db.entries.clear();
    await db.places.clear();
    await db.bills.clear();
    await db.cards.clear();
    await db.goals.clear();
    await db.closings.clear();
    await db.closings.bulkAdd(next.closings ?? []);
    await db.preferences.put(
      next.preferences ?? initialPreferences(today()),
      "main",
    );
    await db.goals.bulkAdd(next.goals ?? []);
    if (next.card) await db.cards.put(next.card, "main");
    await db.places.bulkAdd(next.places);
    await db.entries.bulkAdd(next.entries);
    await db.bills.bulkAdd(next.bills);
    await writePlan(next.plan ?? emptyPlan(), today());
    await db.debts.put(next.debts ?? emptyDebts(), "main");
  });
  alert("Respaldo importado.");
}
export function backupText(d: Data) {
  const preferences = {
    ...(d.preferences ?? initialPreferences(today())),
    lastExport: today(),
  };
  return JSON.stringify({
    app: "mi-saldo",
    version: 8,
    closings: d.closings ?? [],
    debts: d.debts ?? emptyDebts(),
    plan: d.plan ?? emptyPlan(),
    ...d,
    preferences,
    card: d.card ?? null,
    goals: d.goals ?? [],
  });
}
export async function sendFile(file: File, d?: Data) {
  let shared = false;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      shared = true;
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
  }
  if (!shared) {
    const a = document.createElement("a");
    a.download = file.name;
    a.href = URL.createObjectURL(file);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  if (d)
    await savePreferences(d, {
      ...(d.preferences ?? initialPreferences(today())),
      lastExport: today(),
    });
  return true;
}
