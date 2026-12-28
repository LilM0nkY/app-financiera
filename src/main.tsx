import { PaymentFields } from "./Expenses";
import { paymentMethods } from "./simulation";
import {
  allocate,
  firstPlace,
  paymentLabel,
  placeKey,
  validParts,
  type Part,
} from "./payments";
import { planningActive } from "./planning";
import { createRoot } from "react-dom/client";
import { useState, useEffect, lazy, Suspense } from "react";
import { PrivacyGate, PrivacySettings, usePrivacy } from "./Privacy";
const Files = lazy(() => import("./Files"));
import {
  HashRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useParams,
  Navigate,
  useLocation,
} from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { registerSW } from "virtual:pwa-register";
import {
  House,
  LayoutGrid,
  LayoutDashboard,
  Plus,
  History,
  Settings,
  ChevronRight,
  ArrowLeftRight,
  SlidersHorizontal,
  ReceiptText,
  Star,
  Shapes,
  Trash2,
  LockKeyhole,
  Pencil,
  Eye,
  EyeOff,
  Check,
} from "lucide-react";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "./style.css";
import { Accounts, HomeAccounts, NewBill, Details } from "./Accounts";
import { summary, linked } from "./bills";
import { calendar } from "./credit";
import {
  Badge,
  Categories,
  CategoryLink,
  FiltersPanel,
  BackupNotice,
  QuickAdd,
  ExtraFields,
} from "./Personalize";
import {
  labels,
  categoryFor,
  draft,
  emptyFilters,
  filterRows,
} from "./personal";
import { CardHome, CardPage } from "./Card";
import { Goals, Report, Shortcuts } from "./Goals";
import { savings } from "./savings";
import { DailyHome, Planner } from "./Planner";
import { postIncomes } from "./db";
import { Loans, LoanHome } from "./Loans";
import { CreditCard, HandCoins } from "lucide-react";
import {
  available,
  balances,
  categories,
  displayDate,
  kinds,
  money,
  today,
  type Data,
  type Entry,
  type Place,
} from "./model";
import { read, savePlace, saveEntry, removeEntry } from "./db";
import { readLayout, readDevice, updateDevice } from "./db";
import { release, type Device } from "./intro";
import { UserRound, Share, Sparkles, X } from "lucide-react";
const Welcome = lazy(() => import("./Welcome"));
const Community = lazy(() => import("./Community"));
import type { Layout } from "./layout";
import { QuickLinks, Menu, Customize } from "./Customize";
import "./design.css";
import { cards } from "./debts";
import {
  createVisits,
  Visits,
  BackButton,
  useVisit,
  useReturn,
  usePageState,
  LastPlace,
  useDefaultPlace,
  placeIcon,
  PlaceButtons,
  useSaving,
  saved,
  SavedNotice,
  useKeyboard,
} from "./Daily";
import "./daily.css";
registerSW();
navigator.storage?.persist?.().catch(() => false);
async function run(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    alert(
      e instanceof Error ? e.message : "No se pudo completar la operación.",
    );
  }
}
function Header({ title }: { title: string }) {
  return (
    <header>
      <BackButton />
      <h1>{title}</h1>
    </header>
  );
}
function List({
  d,
  all = false,
  hidden = false,
}: {
  d: Data;
  all?: boolean;
  hidden?: boolean;
}) {
  const [filters, setFilters] = usePageState("filters", emptyFilters);
  const rows = filterRows(d, filters);
  const search = all && (
    <FiltersPanel d={d} f={filters} set={setFilters} count={rows.length} />
  );
  if (!rows.length && Object.values(filters).some(Boolean))
    return (
      <>
        {search}
        <p className="emptybill">No hay movimientos que coincidan.</p>
      </>
    );
  const name = (id: string) => d.places.find((p) => p.id === id)?.name;
  if (!rows.length)
    return (
      <Link to="/agregar" className="empty panel">
        <span className="icon">
          <ReceiptText />
        </span>
        <div>
          <strong>Sin movimientos</strong>
          <small>Agrega el primero para empezar</small>
        </div>
        <ChevronRight size={18} />
      </Link>
    );
  return (
    <>
      {search}
      {(all ? rows : rows.slice(0, 5)).map((m, i) => {
        const category = categoryFor(d, m.category);
        const payment = linked(d, m.id);
        const goal = d.goals?.find((g) => g.expense === m.id);
        const Icon =
          m.kind === "Préstamo"
            ? HandCoins
            : m.url
              ? CreditCard
              : m.kind === "Traspaso"
                ? ArrowLeftRight
                : m.kind === "Ajuste"
                  ? SlidersHorizontal
                  : Shapes;
        const incoming =
          m.kind === "Ingreso" || (m.kind === "Préstamo" && m.amount > 0);
        return (
          <div key={m.id}>
            {all && rows[i - 1]?.date !== m.date && (
              <h2 className="historyDay">
                <span>{displayDate(m.date)}</span>
                <small>
                  {new Date(m.date + "T12:00:00").toLocaleDateString("es-CL", {
                    weekday: "long",
                  })}
                </small>
              </h2>
            )}
            <Link
              className="entry panel movement"
              to={
                goal
                  ? "/metas/" + goal.id
                  : m.url
                    ? m.url
                    : payment
                      ? "/cuentas/" + payment.bill.id + "/" + payment.index
                      : "/editar/" + m.id
              }
            >
              {category ? (
                <Badge c={category} />
              ) : (
                <span className="icon">
                  <Icon size={21} />
                </span>
              )}
              <div>
                <strong>
                  {m.favorite && (
                    <Star
                      size={13}
                      className="favoriteStar"
                      fill="currentColor"
                    />
                  )}
                  {m.description ||
                    goal?.name ||
                    m.label ||
                    payment?.bill.name ||
                    category?.name ||
                    m.kind}
                </strong>
                <small>
                  {m.kind === "Compra" || m.kind === "Saldo inicial"
                    ? (m.cardLabel ?? "Crédito") +
                      " · " +
                      (m.kind === "Saldo inicial"
                        ? "Saldo inicial"
                        : category?.name)
                    : (m.description
                        ? (category?.name || m.kind) + " · "
                        : "") +
                      (m.parts ? paymentLabel(d, m.parts) : name(m.place))}
                  {m.to ? " → " + name(m.to) : ""}
                  {!all ? " · " + displayDate(m.date) : ""}
                </small>
              </div>
              <b className={incoming ? "green" : ""}>
                {hidden
                  ? "••••"
                  : (incoming ? "+" : "") +
                    money(
                      m.kind === "Gasto" || m.kind === "Pago"
                        ? -m.amount
                        : m.amount,
                    )}
              </b>
            </Link>
          </div>
        );
      })}
    </>
  );
}
function Home({
  d,
  layout,
  device,
}: {
  d: Data;
  layout: Layout;
  device: Device;
}) {
  const accounts = summary(calendar(d), today());
  const { total, byPlace } = balances(d);
  const { settings, lock, locked } = usePrivacy();
  const [hidden, hide] = useState(settings.hide);
  useEffect(() => {
    if (settings.hide) hide(true);
  }, [settings.hide, locked]);
  const show = (n: number) => (hidden ? "••••" : money(n));
  const content = {
    places: (
      <>
        <div className="spread">
          <h2>Por lugar</h2>
          <Link className="text" to="/ajustes">
            Editar
          </Link>
        </div>
        <section
          className={
            d.places.some(
              (p) => p.active && show(byPlace.get(p.id)!).length > 9,
            )
              ? "places largeBalances"
              : "places"
          }
        >
          {d.places
            .filter((p) => p.active)
            .map((p) => {
              const Icon = placeIcon(p.id);
              return (
                <Link
                  key={p.id}
                  to={"/agregar/ajuste/" + p.id}
                  className="panel place"
                >
                  <span className="icon">
                    <Icon size={20} />
                  </span>
                  <small>{p.name}</small>
                  <strong>{show(byPlace.get(p.id)!)}</strong>
                </Link>
              );
            })}
        </section>
      </>
    ),
    recent: (
      <>
        <div className="spread">
          <h2>Últimos movimientos</h2>
          <Link to="/historial" className="text">
            Ver todos
          </Link>
        </div>
        <List d={d} hidden={hidden} />
      </>
    ),
    daily: <DailyHome d={d} show={show} />,
    bills: <HomeAccounts data={accounts} show={show} />,
    credit: <CardHome d={d} show={show} />,
    loans: <LoanHome d={d} show={show} />,
    goals: <Shortcuts d={d} show={show} />,
  };
  return (
    <div className={"dashboard" + (layout.compact ? " dense" : "")}>
      <header className="spread">
        <div>
          <small className="today">
            {new Date(today() + "T12:00:00").toLocaleDateString("es-CL", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </small>
          <h1 className="greeting">
            {device.name ? "Hola, " + device.name : "Hola"}
          </h1>
        </div>
        <div className="privacyLink">
          {settings.pin && (
            <button
              className="circle"
              aria-label="Bloquear ahora"
              onClick={lock}
            >
              <LockKeyhole size={18} />
            </button>
          )}
          <Link to="/menu" className="circle" aria-label="Menú">
            <LayoutGrid size={20} />
          </Link>
          <Link to="/ajustes" className="circle" aria-label="Ajustes">
            <Settings size={21} />
          </Link>
        </div>
      </header>
      <section
        data-scenery={layout.style}
        className={
          "hero scenery" + (show(total).length > 11 ? " longTotal" : "")
        }
      >
        <div>
          Saldo total{" "}
          <button
            aria-label={hidden ? "Mostrar saldos" : "Ocultar saldos"}
            onClick={() => hide(!hidden)}
          >
            {hidden ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
        <strong
          style={{
            fontSize:
              "min(41px," +
              145 / show(total).length +
              "vw," +
              570 / show(total).length +
              "px)",
          }}
        >
          {show(total)}
        </strong>
        <div className="available">
          Disponible{" "}
          <b>{show(available(total, savings(d), accounts.commitments))}</b>
        </div>
      </section>
      <BackupNotice d={d} />

      <QuickLinks layout={layout} />
      {device.seen < release && (
        <div className="panel releaseNotice">
          <Link to="/novedades">
            <Sparkles size={19} />
            Novedades de Mi saldo
          </Link>
          <button
            aria-label="Ocultar novedades"
            onClick={() => run(() => updateDevice({ seen: release }))}
          >
            <X size={17} />
          </button>
        </div>
      )}
      {layout.order
        .filter(
          (k) =>
            !layout.hidden.includes(k) &&
            (k !== "daily" || planningActive(d, today())) &&
            (k !== "credit" || cards(d).length > 0) &&
            (k !== "loans" || !!d.debts?.loans.length),
        )
        .map((k) => (
          <div key={k} data-block={k}>
            {content[k]}
          </div>
        ))}
      <Link className="editLayout" to="/personalizar">
        <LayoutDashboard size={17} />
        Personalizar Inicio
      </Link>
    </div>
  );
}
function Editor({ d }: { d: Data }) {
  const { pathname } = useLocation();
  return <EntryForm key={pathname} d={d} />;
}
function EntryForm({ d }: { d: Data }) {
  const { id, mode, location } = useParams();
  const { source } = useParams();
  const planned =
    mode === "previsto"
      ? d.plan?.expenses?.find((e) => e.id === location)
      : undefined;
  const old = d.entries.find((e) => e.id === id);
  const seed = old ?? (source ? draft(d, source, today()) : undefined);
  const [description, setDescription] = useState(
    seed?.description ?? planned?.name ?? "",
  );
  const [favorite, toggle] = useState(!!old?.favorite);
  const options = d.places.filter(
    (p) =>
      p.active ||
      p.id === old?.place ||
      p.id === old?.to ||
      !!old?.parts?.some((x) => x.key === placeKey(p.id)),
  );
  const [kind, setKind] = useState<Entry["kind"]>(
    seed?.kind ||
      (mode === "ajuste"
        ? "Ajuste"
        : mode === "traspaso"
          ? "Traspaso"
          : "Gasto"),
  );
  const last = useDefaultPlace(d.places);
  const [place, setPlace] = useState(
    seed?.place ||
      (mode === "previsto" ? last : location) ||
      (mode ? options[0].id : last),
  );
  const [to, setTo] = useState(seed?.to || "");
  const dest =
    options.find((p) => p.id === to && p.id !== place) ||
    options.find((p) => p.id !== place);
  const [category, setCat] = useState(
    (seed?.kind === "Gasto" && seed.category) || categories[0],
  );
  const [date, setDate] = useState(old?.date || today());
  const [amount, setAmount] = useState(
    seed
      ? String(Math.abs(seed.amount))
      : planned
        ? String(planned.amount)
        : "",
  );
  const [selected, choose] = useState<Part[] | undefined>(seed?.parts);
  const mixed = kind === "Gasto" ? selected : undefined;
  const parts = mixed ? allocate(mixed, Number(amount)) : undefined;
  const methods = kind === "Gasto" || seed?.parts ? paymentMethods(d) : [];
  const invalid =
    parts &&
    (!validParts(parts, Number(amount)) ||
      parts.some((p) => !methods.some((m) => m.key === p.key)));
  const [negative, setNegative] = useState((seed?.amount || 0) < 0);
  const back = useReturn();
  const { once, busy } = useSaving();
  useKeyboard();
  if (mode === "previsto" && !planned) return <Navigate to="/plan" replace />;
  if (source && !seed) return <Navigate to="/historial" replace />;
  if (
    source &&
    seed &&
    ([seed.place, seed.to].some((k) => k && !options.some((p) => p.id === k)) ||
      seed.parts?.some((p) => !methods.some((m) => m.key === p.key)))
  )
    return (
      <>
        <Header title="Duplicar" />
        <p>
          Reactiva los lugares archivados antes de duplicar este movimiento.
        </p>
        <Link className="primary" to="/ajustes">
          Abrir Ajustes
        </Link>
      </>
    );
  if (id && (!old || linked(d, id) || d.goals?.some((g) => g.expense === id)))
    return <Navigate to="/historial" />;
  const transfer = kind === "Traspaso",
    adjust = kind === "Ajuste";
  const finish = () =>
    planned
      ? back("/plan", ["/plan"])
      : old
        ? back("/historial", ["/historial"])
        : back("/", ["/"]);
  function submit() {
    return run(async () => {
      if (invalid) return;
      if (
        parts?.some((p) => {
          const method = methods.find((m) => m.key === p.key);
          const before = old?.parts?.find((x) => x.key === p.key)?.amount ?? 0;
          return (
            method?.card &&
            p.amount > before &&
            p.amount - before > method.balance
          );
        }) &&
        !confirm(
          "La compra superará el cupo de una tarjeta. ¿Registrar de todas formas?",
        )
      )
        return;
      const entry: Entry = {
        id: old?.id || crypto.randomUUID(),
        created: old?.created ?? Date.now(),
        kind,
        place: parts ? firstPlace(parts) : place,
        ...(parts ? { parts } : {}),
        date,
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(favorite ? { favorite: true } : {}),
        amount: Number(amount) * (adjust && negative ? -1 : 1),
        ...(transfer ? { to: dest?.id } : kind === "Gasto" ? { category } : {}),
      };
      await saveEntry(d, entry, planned?.id);
      saved();
      finish();
    });
  }
  return (
    <>
      <Header
        title={
          planned
            ? "Registrar gasto"
            : old
              ? "Editar movimiento"
              : source
                ? "Duplicar movimiento"
                : "Agregar"
        }
      />
      {!old && !source && !mode && <QuickAdd d={d} />}
      {!mixed && !planned && !old && d.card && kind === "Gasto" && (
        <Link className="text" to="/tarjeta/compra">
          <CreditCard size={18} />
          Compra con tarjeta de crédito
          <ChevronRight size={16} />
        </Link>
      )}
      {planned ? (
        <p>Al guardar, este movimiento reemplazará el gasto previsto.</p>
      ) : (
        <div className="tabs">
          {kinds.map((k) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
            >
              {k}
            </button>
          ))}
        </div>
      )}
      <form
        className="moneyForm"
        onSubmit={(e) => {
          e.preventDefault();
          void once(submit);
        }}
      >
        <label className="amount">
          {adjust ? "Monto del cambio" : "Monto"}
          <input
            required
            aria-label="Monto"
            autoFocus={!old}
            enterKeyHint="done"
            inputMode="numeric"
            placeholder="$0"
            style={{ fontSize: amount.length > 10 ? 28 : 42 }}
            value={amount ? money(+amount) : ""}
            onChange={(e) =>
              setAmount(e.target.value.replace(/\D/g, "").slice(0, 15))
            }
          />
        </label>
        {adjust ? (
          <>
            <div className="tabs">
              <button
                type="button"
                aria-pressed={!negative}
                onClick={() => setNegative(false)}
              >
                Sumar
              </button>
              <button
                type="button"
                aria-pressed={negative}
                onClick={() => setNegative(true)}
              >
                Restar
              </button>
            </div>
            <p>
              El ajuste suma o resta el monto indicado al saldo. No cuenta como
              ingreso ni gasto.
            </p>
          </>
        ) : (
          kind === "Gasto" && (
            <fieldset className="choices">
              <legend>Categoría</legend>
              <div>
                {labels(d)
                  .filter((c) => c.active || c.id === category)
                  .map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      aria-pressed={category === c.id}
                      onClick={() => setCat(c.id)}
                    >
                      <Badge c={c} />
                      <span>
                        {c.name}
                        {!c.active ? " (archivada)" : ""}
                      </span>
                    </button>
                  ))}
              </div>
            </fieldset>
          )
        )}
        {mixed ? (
          <>
            <div className="spread">
              <h2>Métodos de pago</h2>
              <button
                type="button"
                className="text"
                onClick={() => {
                  setPlace(firstPlace(mixed) || last);
                  choose(undefined);
                }}
              >
                Un solo lugar
              </button>
            </div>
            <PaymentFields
              methods={methods}
              selected={mixed}
              choose={choose}
              amount={Number(amount)}
              date={date}
            />
            {mixed.some((p) => !methods.some((m) => m.key === p.key)) && (
              <p className="late">
                Reactiva los lugares archivados antes de editar el reparto.
              </p>
            )}
          </>
        ) : (
          <>
            <PlaceButtons
              title={transfer ? "Desde" : "Lugar"}
              options={options}
              value={place}
              choose={setPlace}
            />
            {kind === "Gasto" && methods.length > 1 && (
              <button
                type="button"
                className="text wide"
                onClick={() => {
                  const first = placeKey(place);
                  const next =
                    methods.find((m) => m.card) ??
                    methods.find((m) => m.key !== first)!;
                  choose([
                    { key: first, amount: 0 },
                    { key: next.key, amount: 0 },
                  ]);
                }}
              >
                <Plus size={17} />
                Combinar métodos
              </button>
            )}
          </>
        )}
        {transfer &&
          (dest ? (
            <PlaceButtons
              title="Hacia"
              options={options.filter((p) => p.id !== place)}
              value={dest.id}
              choose={setTo}
            />
          ) : (
            <Link className="text" to="/ajustes">
              Activa otro lugar en Ajustes
            </Link>
          ))}
        <label>
          Fecha
          <span className="date">
            {displayDate(date) || "Selecciona la fecha"}
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </span>
        </label>
        <ExtraFields
          description={description}
          setDescription={setDescription}
          favorite={favorite}
          toggle={toggle}
          copy={old ? "/duplicar/" + old.id : undefined}
        />
        <div className="saveDock">
          <button
            className="primary"
            disabled={busy || invalid || !Number(amount) || (transfer && !dest)}
          >
            Guardar
          </button>
        </div>
      </form>
      {old && (
        <button
          className="danger"
          onClick={() =>
            confirm(
              old.parts
                ? "¿Borrar el gasto completo y todas sus cuotas?"
                : "¿Borrar este movimiento y actualizar los saldos?",
            ) &&
            run(async () => {
              await removeEntry(d, old);
              finish();
            })
          }
        >
          <Trash2 size={18} />
          Borrar movimiento
        </button>
      )}
    </>
  );
}
function PlaceRow({ p, d }: { p: Place; d: Data }) {
  const [editing, edit] = useState(!p.id);
  const [name, rename] = useState(p.name);
  return (
    <form
      className="row panel"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await savePlace(d, {
            ...p,
            id: p.id || crypto.randomUUID(),
            name: name.trim(),
          });
          edit(!p.id);
          if (!p.id) rename("");
        });
      }}
    >
      {editing ? (
        <>
          <input
            aria-label={p.id ? "Nombre" : "Nuevo lugar"}
            placeholder="Nuevo lugar"
            required
            maxLength={30}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
          <button aria-label="Guardar lugar">
            {p.id ? <Check /> : <Plus />}
          </button>
        </>
      ) : (
        <>
          <strong>{p.name}</strong>
          <button
            type="button"
            aria-label={"Editar " + p.name}
            onClick={(e) => {
              e.preventDefault();
              edit(true);
            }}
          >
            <Pencil size={17} />
          </button>
          <button
            type="button"
            className="text"
            onClick={() => run(() => savePlace(d, { ...p, active: !p.active }))}
          >
            {p.active ? "Archivar" : "Activar"}
          </button>
        </>
      )}
    </form>
  );
}
function SettingsPage({ d }: { d: Data }) {
  const { search } = useLocation();
  useEffect(() => {
    if (search === "?lugares")
      requestAnimationFrame(() =>
        document.getElementById("lugares")?.scrollIntoView(),
      );
  }, [search]);
  const [ready, setReady] = useState(false);
  const [persist, setPersist] = useState(false);
  useEffect(() => {
    navigator.serviceWorker?.ready.then(() => setReady(true));
    navigator.storage
      ?.persisted?.()
      .then(setPersist)
      .catch(() => {});
  }, []);
  return (
    <>
      <Header title="Ajustes" />
      <div className="panel directory">
        <Link to="/perfil">
          <UserRound size={19} />
          Nombre, tutorial y privacidad
          <ChevronRight size={17} />
        </Link>
        <Link to="/compartir">
          <Share size={18} />
          Compartir la app
          <ChevronRight size={17} />
        </Link>
      </div>
      <Link className="panel featureLink" to="/personalizar">
        <LayoutDashboard size={19} />
        Personalizar Inicio
        <ChevronRight size={17} />
      </Link>
      <PrivacySettings />
      <CategoryLink />
      <h2 id="lugares">Lugares</h2>
      {d.places.map((p) => (
        <PlaceRow key={p.id + p.name} p={p} d={d} />
      ))}
      <PlaceRow p={{ id: "", name: "", active: true }} d={d} />
      <p>Puedes archivar lugares con saldo cero. Su historial se conserva.</p>
      <Suspense fallback={<p>Abriendo respaldos…</p>}>
        <Files d={d} />
      </Suspense>
      <p>
        {ready
          ? "Lista para usar sin internet."
          : "Uso sin conexión aún sin confirmar."}
        <br />
        {persist
          ? "Almacenamiento persistente concedido."
          : "El navegador no ha confirmado la persistencia."}
      </p>
    </>
  );
}
function Scroll() {
  useVisit();
  const { pathname } = useLocation();
  useEffect(() => {
    if (document.querySelector(".moneyForm")) return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      document.querySelector("main.appView")?.animate?.(
        [
          { opacity: 0.92, transform: "translateY(4px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 175, easing: "ease-out" },
      );
  }, [pathname]);
  return null;
}
function App() {
  const [visits] = useState(createVisits);
  const [day, setDay] = useState(today);
  useEffect(() => {
    void run(() => postIncomes(day));
  }, [day]);
  useEffect(() => {
    const refresh = () => setDay(today());
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const d = useLiveQuery(read);
  const layout = useLiveQuery(readLayout);
  const device = useLiveQuery(readDevice);
  if (!d || !layout || device === undefined) return <p>Abriendo tus datos…</p>;
  if (!device)
    return (
      <HashRouter>
        <Suspense fallback={<p>Abriendo Mi saldo…</p>}>
          <Welcome d={d} />
        </Suspense>
      </HashRouter>
    );
  return (
    <HashRouter useTransitions={false}>
      <Visits.Provider value={visits}>
        <LastPlace.Provider value={device.lastPlace}>
          <Scroll />
          <SavedNotice />
          <main className="appView">
            <Routes>
              <Route
                path="/"
                element={<Home d={d} layout={layout} device={device} />}
              />
              <Route path="/menu" element={<Menu />} />
              {["/guia", "/perfil", "/compartir", "/novedades"].map((path) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <Suspense fallback={<p>Abriendo Mi saldo…</p>}>
                      <Community device={device} />
                    </Suspense>
                  }
                />
              ))}
              <Route
                path="/personalizar"
                element={<Customize layout={layout} />}
              />
              <Route path="/plan/:tab?" element={<Planner d={d} />} />
              <Route path="/metas/:id?" element={<Goals d={d} />} />
              <Route path="/resumen" element={<Report d={d} />} />
              <Route path="/prestamos/:id?" element={<Loans d={d} />} />
              <Route
                path="/tarjeta/:mode?/:key?"
                element={<CardPage d={d} />}
              />
              <Route path="/cuentas" element={<Accounts d={d} />} />
              <Route path="/cuentas/nueva" element={<NewBill d={d} />} />
              <Route path="/cuentas/:bill/:index" element={<Details d={d} />} />
              <Route
                path="/agregar/:mode?/:location?"
                element={<Editor key="new" d={d} />}
              />
              <Route path="/editar/:id" element={<Editor key="edit" d={d} />} />
              <Route path="/duplicar/:source" element={<Editor d={d} />} />
              <Route path="/categorias" element={<Categories d={d} />} />
              <Route
                path="/historial"
                element={
                  <>
                    <Header title="Historial" />
                    <List d={d} all />
                  </>
                }
              />
              <Route path="/ajustes" element={<SettingsPage d={d} />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </main>
          <nav aria-label="Principal">
            <NavLink to="/">
              <House />
              Inicio
            </NavLink>
            <NavLink className="add" to="/agregar">
              <Plus size={21} />
              Agregar
            </NavLink>
            <NavLink to="/historial">
              <History />
              Historial
            </NavLink>
          </nav>
        </LastPlace.Provider>
      </Visits.Provider>
    </HashRouter>
  );
}
createRoot(document.getElementById("root")!, {
  onUncaughtError: (error) => {
    console.error(error);
    document.getElementById("root")!.textContent =
      "No se pudo abrir la app. Recarga sin borrar los datos y comprueba el almacenamiento.";
  },
}).render(
  <PrivacyGate>
    <App />
  </PrivacyGate>,
);
