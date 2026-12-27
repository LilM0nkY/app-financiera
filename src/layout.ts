export const blocks = {
  daily: "Planificación",
  places: "Por lugar",
  bills: "Cuentas por pagar",
  credit: "Tarjetas",
  loans: "Préstamos",
  goals: "Metas y resumen",
  recent: "Últimos movimientos",
};
export const destinations = {
  places: ["Lugares", "/ajustes?lugares"],
  recent: ["Historial", "/historial"],
  transfer: ["Traspasar", "/agregar/traspaso"],
  adjust: ["Ajustar saldo", "/agregar/ajuste"],
  bills: ["Cuentas", "/cuentas"],
  calendar: ["Calendario", "/resumen?tab=Calendario"],
  plan: ["Presupuestos", "/plan"],
  income: ["Ingresos", "/plan/ingresos"],
  forecast: ["Proyección", "/plan/proyeccion"],
  card: ["Tarjetas", "/tarjeta"],
  loans: ["Préstamos", "/prestamos"],
  goals: ["Metas", "/metas"],
  report: ["Resumen", "/resumen"],
  compare: ["Comparar", "/resumen?tab=Comparar"],
  close: ["Cierre", "/resumen?tab=Cierre"],
  newBill: ["Nueva cuenta", "/cuentas/nueva"],
  categories: ["Categorías", "/categorias"],
  backup: ["Respaldo", "/ajustes?respaldo"],
} as const;
export type Action = keyof typeof destinations;
export type Block = keyof typeof blocks;
export const styles = ["Cordillera", "Atardecer", "Simple"] as const;
export type Layout = {
  order: Block[];
  hidden: Block[];
  actions: Action[];
  style: (typeof styles)[number];
  compact: boolean;
};
export const defaults: Layout = {
  order: Object.keys(blocks) as Block[],
  hidden: [],
  actions: ["transfer", "adjust", "bills", "calendar"],
  style: "Cordillera",
  compact: false,
};
export function rearrange<T>(list: T[], from: number, to: number) {
  const next = list.slice();
  if (from >= 0 && from < list.length && to >= 0 && to < list.length)
    [next[from], next[to]] = [next[to], next[from]];
  return next;
}
export function shortcut(layout: Layout, index: number, id: Action) {
  const current = layout.actions.indexOf(id);
  const actions =
    current < 0
      ? layout.actions.map((item, i) => (i === index ? id : item))
      : rearrange(layout.actions, index, current);
  return { ...layout, actions };
}
export function validLayout(value: Layout) {
  const unique = (items: string[], options: object) =>
    Array.isArray(items) &&
    items.every((k) => typeof k === "string" && Object.hasOwn(options, k)) &&
    new Set(items).size === items.length;
  return (
    !!value &&
    styles.includes(value.style) &&
    typeof value.compact === "boolean" &&
    unique(value.order, blocks) &&
    value.order.length === defaults.order.length &&
    unique(value.hidden, blocks) &&
    unique(value.actions, destinations) &&
    value.actions.length === 4
  );
}
