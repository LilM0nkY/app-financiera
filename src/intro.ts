import type { Data, Entry, Place } from "./model";

export const release = 12;
// Only the public start URL belongs in links, clipboard text and the QR.
export const publicLink = "https://lilm0nky.github.io/app-financiera/";
export type Device = { name: string; seen: number; lastPlace?: string };
export type Opening = { id: string; name: string; amount: number };

export function profileName(input: string) {
  const name = input.trim().replace(/\s+/g, " ");
  if (name.length > 24) throw Error("Usa un nombre de hasta 24 caracteres.");
  return name;
}

export function openingData(
  items: Opening[],
  date: string,
): Pick<Data, "places" | "entries"> {
  const places: Place[] = [],
    entries: Entry[] = [];
  const names = new Set<string>();
  if (!items.length) throw Error("Conserva al menos un lugar.");
  for (const item of items) {
    const name = item.name.trim().replace(/\s+/g, " ");
    if (!name || name.length > 30)
      throw Error("Escribe un nombre para cada lugar.");
    const key = name.normalize("NFC").toLocaleLowerCase("es");
    if (names.has(key))
      throw Error("Elige nombres distintos para los lugares.");
    names.add(key);
    if (!Number.isSafeInteger(item.amount))
      throw Error("Revisa los saldos iniciales.");
    places.push({ id: item.id, name, active: true });
    if (item.amount)
      entries.push({
        id: crypto.randomUUID(),
        kind: "Ajuste",
        date,
        place: item.id,
        amount: item.amount,
        created: Date.now(),
        description: "Saldo inicial",
      });
  }
  return { places, entries };
}
