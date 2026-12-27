import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import {
  HashRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useNavigate,
  useParams,
  Navigate,
  useLocation,
} from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { registerSW } from "virtual:pwa-register";
import {
  House,
  Plus,
  History,
  Settings,
  ChevronLeft,
  ChevronRight,
  Wallet,
  Banknote,
  Landmark,
  PiggyBank,
  ArrowLeftRight,
  SlidersHorizontal,
  ReceiptText,
  Star,
  Shapes,
  Trash2,
  Download,
  Upload,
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
  CategoryOptions,
  Categories,
  CategoryLink,
  FiltersPanel,
  BackupNotice,
  QuickAdd,
  ExtraFields,
} from "./Personalize";
import { categoryFor, draft, emptyFilters, filterRows } from "./personal";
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
import { read, savePlace, saveEntry, removeEntry, restore, backup } from "./db";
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
const placeIcon = (id: string) =>
  ({ l0: Banknote, l1: Landmark, l2: PiggyBank })[id] || Wallet;
function Header({ title }: { title: string }) {
  return (
    <header>
      <Link className="circle" aria-label="Volver al inicio" to="/">
        <ChevronLeft />
      </Link>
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
  const [filters, setFilters] = useState(emptyFilters);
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
              <h2>{displayDate(m.date)}</h2>
            )}
            <Link
              className="entry panel"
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
                        : "") + name(m.place)}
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
function Home({ d }: { d: Data }) {
  const accounts = summary(calendar(d), today());
  const { total, byPlace } = balances(d);
  const [hidden, hide] = useState(false);
  const show = (n: number) => (hidden ? "••••" : money(n));
  return (
    <>
      <header className="spread">
        <h1>Hola, Benji</h1>
        <Link to="/ajustes" className="circle" aria-label="Ajustes">
          <Settings size={21} />
        </Link>
      </header>
      <section className="hero">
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
              "min(42px," +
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
      <DailyHome d={d} show={show} />
      <div className="spread">
        <h2>Por lugar</h2>
        <Link className="text" to="/ajustes">
          Editar
        </Link>
      </div>
      <section className="places">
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
      <div className="actions">
        <Link to="/agregar/traspaso">
          <ArrowLeftRight size={18} />
          Traspasar
        </Link>
        <Link to="/agregar/ajuste">
          <SlidersHorizontal size={17} />
          Ajustar saldo
        </Link>
      </div>
      <CardHome d={d} show={show} />
      <LoanHome d={d} show={show} />
      <Shortcuts d={d} show={show} />
      <HomeAccounts data={accounts} show={show} />
      <div className="spread">
        <h2>Últimos movimientos</h2>
        <Link to="/historial" className="text">
          Ver todos
        </Link>
      </div>
      <List d={d} hidden={hidden} />
    </>
  );
}
function Editor({ d }: { d: Data }) {
  const { pathname } = useLocation();
  return <EntryForm key={pathname} d={d} />;
}
function EntryForm({ d }: { d: Data }) {
  const { id, mode, location } = useParams();
  const { source } = useParams();
  const old = d.entries.find((e) => e.id === id);
  const seed = old ?? (source ? draft(d, source, today()) : undefined);
  const [description, setDescription] = useState(seed?.description ?? "");
  const [favorite, toggle] = useState(!!old?.favorite);
  const options = d.places.filter(
    (p) => p.active || p.id === old?.place || p.id === old?.to,
  );
  const [kind, setKind] = useState<Entry["kind"]>(
    seed?.kind ||
      (mode === "ajuste"
        ? "Ajuste"
        : mode === "traspaso"
          ? "Traspaso"
          : "Gasto"),
  );
  const [place, setPlace] = useState(seed?.place || location || options[0].id);
  const [to, setTo] = useState(seed?.to || "");
  const dest =
    options.find((p) => p.id === to && p.id !== place) ||
    options.find((p) => p.id !== place);
  const [category, setCat] = useState(seed?.category || categories[0]);
  const [date, setDate] = useState(old?.date || today());
  const [amount, setAmount] = useState(
    seed ? String(Math.abs(seed.amount)) : "",
  );
  const [negative, setNegative] = useState((seed?.amount || 0) < 0);
  const nav = useNavigate();
  if (source && !seed) return <Navigate to="/historial" replace />;
  if (
    source &&
    seed &&
    [seed.place, seed.to].some((k) => k && !options.some((p) => p.id === k))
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
  const finish = () => nav(old ? "/historial" : "/", { replace: true });
  function submit() {
    return run(async () => {
      const entry: Entry = {
        id: old?.id || crypto.randomUUID(),
        created: old?.created ?? Date.now(),
        kind,
        place,
        date,
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(favorite ? { favorite: true } : {}),
        amount: Number(amount) * (adjust && negative ? -1 : 1),
        ...(transfer ? { to: dest?.id } : adjust ? {} : { category }),
      };
      await saveEntry(d, entry);
      finish();
    });
  }
  return (
    <>
      <Header
        title={
          old ? "Editar movimiento" : source ? "Duplicar movimiento" : "Agregar"
        }
      />
      {!old && !source && !mode && <QuickAdd d={d} />}
      {!old && d.card && kind === "Gasto" && (
        <Link className="text" to="/tarjeta/compra">
          <CreditCard size={18} />
          Compra con tarjeta de crédito
          <ChevronRight size={16} />
        </Link>
      )}
      <div className="tabs">
        {kinds.map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {k}
          </button>
        ))}
      </div>
      <form
        className="moneyForm"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className="amount">
          {adjust ? "Monto del cambio" : "Monto"}
          <input
            required
            aria-label="Monto"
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
          !transfer && (
            <label>
              Categoría
              <select value={category} onChange={(e) => setCat(e.target.value)}>
                <CategoryOptions d={d} selected={category} />
              </select>
            </label>
          )
        )}
        <label>
          {transfer ? "Desde" : "Lugar"}
          <select value={place} onChange={(e) => setPlace(e.target.value)}>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {transfer &&
          (dest ? (
            <label>
              Hacia
              <select value={dest.id} onChange={(e) => setTo(e.target.value)}>
                {options
                  .filter((p) => p.id !== place)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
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
        <button
          className="primary"
          disabled={!Number(amount) || (transfer && !dest)}
        >
          Guardar
        </button>
      </form>
      {old && (
        <button
          className="danger"
          onClick={() =>
            confirm("¿Borrar este movimiento y actualizar los saldos?") &&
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
      <CategoryLink />
      <h2>Lugares</h2>
      {d.places.map((p) => (
        <PlaceRow key={p.id + p.name} p={p} d={d} />
      ))}
      <PlaceRow p={{ id: "", name: "", active: true }} d={d} />
      <p>Puedes archivar lugares con saldo cero. Su historial se conserva.</p>
      <h2>Respaldo</h2>
      <BackupNotice d={d} settings />
      <p>
        Los datos quedan en este navegador. Guarda una copia antes de cambiar de
        dispositivo o borrar la app. El archivo JSON contiene tus datos sin
        cifrar.
      </p>
      <button className="primary" onClick={() => run(() => backup(d))}>
        <Download size={18} />
        Exportar respaldo
      </button>
      <label className="import">
        <Upload size={18} />
        Importar respaldo
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) run(() => restore(d, file));
          }}
        />
      </label>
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
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
function App() {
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
  if (!d) return <p>Abriendo tus datos…</p>;
  return (
    <HashRouter>
      <Scroll />
      <main>
        <Routes>
          <Route path="/" element={<Home d={d} />} />
          <Route path="/plan/:tab?" element={<Planner d={d} />} />
          <Route path="/metas/:id?" element={<Goals d={d} />} />
          <Route path="/resumen" element={<Report d={d} />} />
          <Route path="/prestamos/:id?" element={<Loans d={d} />} />
          <Route path="/tarjeta/:mode?/:key?" element={<CardPage d={d} />} />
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
      <nav>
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
    </HashRouter>
  );
}
createRoot(document.getElementById("root")!, {
  onUncaughtError: (error) => {
    console.error(error);
    document.getElementById("root")!.textContent =
      "No se pudo abrir la app. Recarga sin borrar los datos y comprueba el almacenamiento.";
  },
}).render(<App />);
