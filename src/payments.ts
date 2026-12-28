import { cards, cardName } from "./debts";
import { replacePurchase, type Card, type Purchase } from "./credit";
import { type Data, type Entry, money } from "./model";
import { protectedEntry, categoryFor } from "./personal";

export type Part = { key: string; amount: number; count?: number };
export const cardKey = (card: Card) => (card.id ? "card:" + card.id : "main");
export const placeKey = (id: string) => "place:" + id;
export const firstPlace = (parts: Part[]) =>
  parts.find((p) => p.key.startsWith("place:"))?.key.slice(6) ?? "";
export function allocate(selected: Part[], total: number) {
  const rest = total - selected.slice(0, -1).reduce((s, p) => s + p.amount, 0);
  return selected.map((p, i) =>
    i === selected.length - 1 ? { ...p, amount: rest } : p,
  );
}
export function validParts(parts: Part[], total: number) {
  return (
    parts.length > 0 &&
    parts.every((p) => p && typeof p.key === "string" && p.count !== null) &&
    new Set(parts.map((p) => p.key)).size === parts.length &&
    parts.every(
      (p) =>
        Number.isSafeInteger(p.amount) &&
        p.amount > 0 &&
        (p.key.startsWith("place:")
          ? p.count === undefined
          : Number.isInteger(p.count ?? 1) &&
            (p.count ?? 1) >= 1 &&
            (p.count ?? 1) <= Math.min(1200, p.amount)),
    ) &&
    parts.reduce((sum, p) => sum + p.amount, 0) === total
  );
}
export function paymentLabel(d: Data, parts: Part[], detail = false) {
  return parts
    .map((p) => {
      const card = cards(d).find((c) => cardKey(c) === p.key);
      const name = card
        ? cardName(card)
        : d.places.find((x) => placeKey(x.id) === p.key)?.name;
      return (
        name +
        (detail ? " " + money(p.amount) : "") +
        ((p.count ?? 1) > 1 ? " (" + p.count + " cuotas)" : "")
      );
    })
    .join(" + ");
}

// Keep an expense and its billing records consistent, including after importing a backup.
export function validateParts(d: Data) {
  const linked = new Map<string, Purchase>();
  const places = new Set(d.places.map((x) => placeKey(x.id)));
  const fail = () => {
    throw Error("Revisa los montos, métodos y cuotas del gasto combinado.");
  };
  for (const card of cards(d))
    for (const p of card.purchases) {
      if (p.expenseId === undefined) continue;
      const key = cardKey(card) + "/" + p.expenseId;
      if (typeof p.expenseId !== "string" || linked.has(key) || p.charge)
        fail();
      linked.set(key, p);
    }
  for (const e of d.entries) {
    if (e.parts === undefined) continue;
    const parts = e.parts;
    if (
      e.kind !== "Gasto" ||
      protectedEntry(d, e.id) ||
      !Array.isArray(parts) ||
      !validParts(parts, e.amount) ||
      e.place !== firstPlace(parts)
    )
      fail();
    for (const part of parts) {
      if (
        !Object.keys(part).every((k) => ["key", "amount", "count"].includes(k))
      )
        fail();
      if (places.has(part.key)) continue;
      const key = part.key + "/" + e.id;
      const p = linked.get(key);
      if (
        !p ||
        p.amount !== part.amount ||
        p.count !== (part.count ?? 1) ||
        p.date !== e.date ||
        p.category !== e.category
      )
        fail();
      linked.delete(key);
    }
  }
  if (linked.size) fail();
}

export function expenseCards(d: Data, id: string, entry?: Entry) {
  return cards(d).map((c) => {
    const old = c.purchases.find((p) => p.expenseId === id);
    const part = entry?.parts?.find((p) => p.key === cardKey(c));
    if (!part || !entry) return old ? replacePurchase(c, old.id) : c;
    const purchase: Purchase = {
      id: old?.id ?? crypto.randomUUID(),
      expenseId: id,
      created: entry.created,
      name: (
        entry.description ||
        categoryFor(d, entry.category)?.name ||
        "Gasto"
      ).slice(0, 50),
      amount: part.amount,
      category: entry.category!,
      date: entry.date,
      count: part.count ?? 1,
    };
    if (
      old &&
      old.amount === purchase.amount &&
      old.count === purchase.count &&
      old.date === purchase.date
    )
      return {
        ...c,
        purchases: c.purchases.map((p) => (p === old ? purchase : p)),
      };
    return replacePurchase(c, purchase.id, purchase);
  });
}
