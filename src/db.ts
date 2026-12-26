import Dexie, { type Table } from "dexie";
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
};
db.version(1).stores({ places: "id", entries: "id,date,place" });
db.on("populate", () => {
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
export const saveEntry = (d: Data, m: Entry) =>
  change(d, () => db.entries.put(m));
export const removeEntry = (d: Data, m: Entry) =>
  change(d, () => db.entries.delete(m.id));
export async function restore(d: Data, file: File) {
  let next: Data;
  try {
    next = decode(await file.text());
  } catch {
    throw Error(
      "Archivo inválido o versión incompatible. Se conservaron tus datos.",
    );
  }
  if (
    !confirm(
      "Importar " +
        next.places.length +
        " lugares y " +
        next.entries.length +
        " movimientos reemplazará todos tus datos actuales. ¿Continuar?",
    )
  )
    return;
  await change(d, async () => {
    await db.entries.clear();
    await db.places.clear();
    await db.places.bulkAdd(next.places);
    await db.entries.bulkAdd(next.entries);
  });
  alert("Respaldo importado.");
}
export async function backup(d: Data) {
  const file = new File(
    [JSON.stringify({ app: "mi-saldo", version: 1, ...d })],
    "respaldo-" + today() + ".json",
    { type: "application/json" },
  );
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
  }
  const a = document.createElement("a");
  a.download = file.name;
  a.href = URL.createObjectURL(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
