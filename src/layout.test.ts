import { expect, it } from "vitest";
import { defaults, shortcut, rearrange, validLayout } from "./layout";
it("intercambia accesos sin repetir ni modificar la plantilla", () => {
  const next = shortcut(defaults, 1, "calendar");
  expect(next.actions).toEqual(["transfer", "calendar", "bills", "adjust"]);
  expect(defaults.actions[1]).toBe("adjust");
  expect(validLayout(shortcut(next, 2, "report"))).toBe(true);
});
it("conserva el orden al llegar al borde", () => {
  expect(rearrange(defaults.order, 0, -1)).toEqual(defaults.order);
  expect(rearrange(defaults.order, 0, 1)[0]).toBe("places");
});
it("valida el diseño y permite una portada mínima", () => {
  expect(validLayout({ ...defaults, hidden: defaults.order })).toBe(true);
  expect(validLayout({ ...defaults, hidden: ["daily", "daily"] })).toBe(false);
  expect(validLayout({ ...defaults, order: defaults.order.slice(1) })).toBe(
    false,
  );
  expect(
    validLayout({
      ...defaults,
      actions: ["calendar", "transfer", "transfer", "goals"],
    }),
  ).toBe(false);
});
