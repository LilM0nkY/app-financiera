import { usePageState } from "./Daily";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  History,
  Wallet,
  Share,
  BookOpen,
  Sparkles,
  UserRound,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  ArrowLeftRight,
  SlidersHorizontal,
  ReceiptText,
  CalendarDays,
  ChartPie,
  Repeat2,
  TrendingUp,
  CreditCard,
  HandCoins,
  Target,
  ChartNoAxesColumn,
  ChartColumnIncreasing,
  Archive,
  FilePlus2,
  Tags,
  CloudDownload,
  LayoutDashboard,
  Settings,
  Eye,
  EyeOff,
  Check,
  RotateCcw,
} from "lucide-react";
import { Back, useSave } from "./Accounts";
import {
  destinations,
  blocks,
  defaults,
  styles,
  shortcut,
  rearrange,
  type Layout,
  type Action,
} from "./layout";
import { saveLayout } from "./db";
import { normalize } from "./personal";
const icons = {
  places: Wallet,
  recent: History,
  transfer: ArrowLeftRight,
  adjust: SlidersHorizontal,
  bills: ReceiptText,
  calendar: CalendarDays,
  plan: ChartPie,
  income: Repeat2,
  forecast: TrendingUp,
  card: CreditCard,
  loans: HandCoins,
  goals: Target,
  report: ChartNoAxesColumn,
  compare: ChartColumnIncreasing,
  close: Archive,
  newBill: FilePlus2,
  categories: Tags,
  backup: CloudDownload,
};
const titles: Partial<Record<Action, string>> = {
  income: "Ingresos recurrentes",
  bills: "Cuentas por pagar",
  card: "Tarjetas de crédito",
  goals: "Metas de ahorro",
  close: "Cierre mensual",
  report: "Resumen mensual",
  plan: "Gastos previstos y simulador",
  backup: "Respaldos y exportaciones",
  calendar: "Calendario financiero",
};
const sections: [string, Action[]][] = [
  [
    "Dinero",
    [
      "places",
      "recent",
      "transfer",
      "adjust",
      "bills",
      "newBill",
      "card",
      "loans",
    ],
  ],
  ["Planificación", ["plan", "income", "forecast", "goals"]],
  ["Estadísticas", ["report", "calendar", "compare", "close"]],
  ["Configuración", ["categories", "backup"]],
];
export function QuickLinks({ layout }: { layout: Layout }) {
  return (
    <div className="launchers">
      {layout.actions.map((k) => {
        const Icon = icons[k];
        return (
          <Link key={k} to={destinations[k][1]}>
            <span>
              <Icon size={22} />
            </span>
            {destinations[k][0]}
          </Link>
        );
      })}
    </div>
  );
}
export function Menu() {
  const [filter, set] = usePageState("menu", "");
  const query = normalize(filter);
  const extras = (
    [
      ["/perfil", "Nombre y privacidad", UserRound],
      ["/guia", "Primeros pasos", BookOpen],
      ["/novedades", "Novedades", Sparkles],
      ["/compartir", "Compartir la app", Share],
    ] as const
  ).filter(([, title]) =>
    normalize(
      title + " " + (title === "Primeros pasos" ? "tutorial" : ""),
    ).includes(query),
  );
  const matches = sections
    .map(([title, items]) => ({
      title,
      items: items.filter((k) =>
        normalize(
          title +
            (k === "plan" ? " presupuestos gasto diario " : " ") +
            (titles[k] ?? "") +
            " " +
            destinations[k][0],
        ).includes(query),
      ),
    }))
    .filter((group) => group.items.length);
  return (
    <>
      <Back title="Menú" to="/" />
      <Link className="panel featureLink" to="/personalizar">
        <span className="icon">
          <LayoutDashboard size={21} />
        </span>
        <div>
          <span>Personalizar Inicio</span>
          <small>Portada, accesos y secciones</small>
        </div>
        <ChevronRight size={18} />
      </Link>
      <input
        type="search"
        aria-label="Buscar sección"
        placeholder="Buscar sección"
        value={filter}
        onChange={(e) => set(e.target.value)}
      />
      {matches.map(({ title, items }) => (
        <section key={title}>
          <h2>{title}</h2>
          <div className="panel directory">
            {items.map((k) => {
              const Icon = icons[k];
              return (
                <Link key={k} to={destinations[k][1]}>
                  <Icon size={19} />
                  {titles[k] ?? destinations[k][0]}
                  <ChevronRight size={16} />
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      {extras.length > 0 && (
        <section>
          <h2>Mi saldo</h2>
          <div className="panel directory">
            {extras.map(([path, title, Icon]) => (
              <Link key={path} to={path}>
                <Icon size={19} />
                {title}
                <ChevronRight size={16} />
              </Link>
            ))}
          </div>
        </section>
      )}
      {!matches.length && !extras.length && (
        <p>No hay secciones que coincidan.</p>
      )}
      <Link className="panel featureLink" to="/ajustes">
        <Settings size={19} />
        Ajustes
        <ChevronRight size={16} />
      </Link>
    </>
  );
}
export function Customize({ layout }: { layout: Layout }) {
  const [draft, set] = useState(layout);
  const save = useSave();
  const nav = useNavigate();
  const apply = () =>
    save(async () => {
      await saveLayout(draft);
      nav("/", { replace: true });
    });
  const update = (changes: Partial<Layout>) => set({ ...draft, ...changes });
  return (
    <>
      <div className="layoutHeading">
        <Back title="Personalizar Inicio" to="/" />
        <button className="circle" aria-label="Aplicar cambios" onClick={apply}>
          <Check size={21} />
        </button>
      </div>
      <div className="sceneOptions">
        {styles.map((name) => (
          <button
            key={name}
            aria-pressed={draft.style === name}
            onClick={() => update({ style: name })}
          >
            <span data-scenery={name} className="scenery">
              {draft.style === name && <Check size={19} />}
            </span>
            {name}
          </button>
        ))}
      </div>
      <h2>Accesos rápidos</h2>
      <div className="panel pins">
        {draft.actions.map((item, i) => {
          const Icon = icons[item];
          return (
            <label key={i}>
              <Icon size={19} />
              <select
                aria-label={"Acceso " + (i + 1)}
                value={item}
                onChange={(e) =>
                  set(shortcut(draft, i, e.target.value as Action))
                }
              >
                {(Object.keys(destinations) as Action[]).map((k) => (
                  <option key={k} value={k}>
                    {destinations[k][0]}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
      <h2>Secciones</h2>
      <p>
        Usa las flechas para ordenar. Las secciones ocultas siguen en el menú.
      </p>
      <div className="panel sortBlocks">
        {draft.order.map((key, i) => {
          const hidden = draft.hidden.includes(key),
            name = blocks[key];
          return (
            <div key={key}>
              <button
                aria-label={(hidden ? "Mostrar " : "Ocultar ") + name}
                aria-pressed={!hidden}
                onClick={() =>
                  update({
                    hidden: hidden
                      ? draft.hidden.filter((k) => k !== key)
                      : [...draft.hidden, key],
                  })
                }
              >
                {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
              <span>{name}</span>
              {[-1, 1].map((n) => {
                const Icon = n < 0 ? ArrowUp : ArrowDown;
                return (
                  <button
                    key={n}
                    aria-label={(n < 0 ? "Subir " : "Bajar ") + name}
                    disabled={!draft.order[i + n]}
                    onClick={() =>
                      update({ order: rearrange(draft.order, i, i + n) })
                    }
                  >
                    <Icon size={18} />
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <button
        className="panel density"
        role="switch"
        aria-checked={draft.compact}
        onClick={() => update({ compact: !draft.compact })}
      >
        Vista compacta
        <span />
      </button>
      <button className="text wide" onClick={() => set(defaults)}>
        <RotateCcw size={16} />
        Restablecer diseño original
      </button>
      <div className="layoutSave">
        <button className="primary" onClick={apply}>
          Guardar diseño
        </button>
      </div>
    </>
  );
}
