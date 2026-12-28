import { paymentLabel } from "./payments";
import { historyRows } from "./credit";
import { linked } from "./bills";
import { categoryFor } from "./personal";
import { type Data, displayDate } from "./model";

function cell(value: string | number) {
  if (typeof value === "number") return String(value);
  const safe = /^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(value)
    ? "'" + value
    : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function spreadsheet(
  d: Data,
  mode: "movimientos" | "resumen",
  month = "",
) {
  const rows = historyRows(d)
    .filter((r) => r.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
  const place = (id?: string) => d.places.find((p) => p.id === id)?.name ?? "";
  const table: (string | number)[][] = [];
  if (mode === "movimientos") {
    table.push([
      "Fecha",
      "Tipo",
      "Categoría",
      "Detalle",
      "Lugar o tarjeta",
      "Destino",
      "Monto CLP",
    ]);
    for (const r of rows)
      table.push([
        displayDate(r.date),
        r.kind,
        categoryFor(d, r.category)?.name ?? "",
        r.description ||
          r.label ||
          linked(d, r.id)?.bill.name ||
          d.goals?.find((g) => g.expense === r.id)?.name ||
          "",
        r.parts
          ? paymentLabel(d, r.parts, true)
          : r.cardLabel || place(r.place),
        place(r.to),
        r.amount,
      ]);
  } else {
    table.push(["Mes", "Ingresos CLP", "Gastos CLP", "Balance CLP"]);
    const sums = new Map<string, { income: number; expenses: number }>();
    for (const r of rows) {
      const period = r.date.slice(0, 7);
      const sum = sums.get(period) ?? { income: 0, expenses: 0 };
      if (r.kind === "Ingreso") sum.income += r.amount;
      if (r.kind === "Compra" || r.kind === "Gasto") sum.expenses += r.amount;
      sums.set(period, sum);
    }
    for (const [period, s] of sums)
      table.push([
        period.split("-").reverse().join("-"),
        s.income,
        s.expenses,
        s.income - s.expenses,
      ]);
  }
  if (!rows.length) throw Error("No hay movimientos en el período elegido.");
  return (
    "\ufeff" + table.map((row) => row.map(cell).join(";")).join("\r\n") + "\r\n"
  );
}
