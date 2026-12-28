import { paymentLabel } from "./payments";
import { usePageState } from "./Daily";
import { lazy, Suspense } from "react";
const Insights = lazy(() => import("./Insights"));
import { useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import {
  Target,
  ChartNoAxesColumn,
  Plus,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Check,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import {
  today,
  money,
  displayDate,
  balances,
  available,
  type Data,
} from "./model";
import { monthly, status, savings, saved, move, type Goal } from "./savings";
import { dueDate, summary, linked } from "./bills";
import { calendar } from "./credit";
import { saveGoal, deleteGoal, finishGoal, reopenGoal } from "./db";
import { Back, Amount, useSave } from "./Accounts";
import "./goals.css";
import { CategoryOptions } from "./Personalize";
import { categoryFor } from "./personal";
type Props = { d: Data };
const root = "/metas";
const path = (g: Goal) => root + "/" + g.id;
const monthName = (day: string) =>
  new Date(day.slice(0, 7) + "-01T12:00:00").toLocaleDateString("es-CL", {
    month: "long",
    year: "numeric",
  });
export function Shortcuts({
  d,
  show,
}: Props & { show: (n: number) => string }) {
  const n = (d.goals ?? []).filter((g) => !g.expense).length;
  return (
    <div className="shortcuts">
      <Link className="panel" to={root}>
        <Target size={19} />
        <span>Metas de ahorro</span>
        <small>{n ? show(savings(d)) + " en metas" : "Crear una meta"}</small>
      </Link>
      <Link className="panel" to="/resumen">
        <ChartNoAxesColumn size={19} />
        <span>Resumen mensual</span>
        <small>{monthName(today())}</small>
      </Link>
    </div>
  );
}
function Progress({ g }: { g: Goal }) {
  const { amount, left, percent, suggestion } = status(g, today());
  return (
    <>
      <div className="billhead">
        <strong>{g.name}</strong>
        <b className={g.expense ? "green" : "blue"}>
          {g.expense ? "Cumplida" : percent + "%"}
        </b>
      </div>
      <progress value={amount} max={g.target} />
      <div className="billhead">
        <span>{money(amount)}</span>
        <small>de {money(g.target)}</small>
      </div>
      {!g.expense && (
        <small className="hint">
          {left === 0
            ? "Lista para marcar como cumplida"
            : g.deadline && g.deadline < today()
              ? "Fecha pasada · Faltan " + money(left)
              : suggestion
                ? "Sugerencia mensual · " + money(suggestion)
                : "Faltan " + money(left)}
        </small>
      )}
    </>
  );
}
export function Goals({ d }: Props) {
  const { id } = useParams();
  const list = d.goals ?? [];
  const g = list.find((x) => x.id === id);
  const active = list.filter((x) => !x.expense);
  const done = list.filter((x) => x.expense);
  if (id === "nueva") return <Form d={d} />;
  if (id)
    return g ? <Detail key={id} d={d} g={g} /> : <Navigate to={root} replace />;
  const item = (x: Goal) => (
    <Link className="panel goalItem" to={path(x)} key={x.id}>
      <Progress g={x} />
    </Link>
  );
  return (
    <>
      <Back title="Metas de ahorro" to="/" />
      <section className="panel billinfo goalHero">
        <Target />
        <small>Ahorrado en metas activas</small>
        <strong>{money(savings(d))}</strong>
        <small>
          El ahorro sigue en tu saldo total y se descuenta del disponible.
        </small>
      </section>
      <Link className="primary" to="/metas/nueva">
        <Plus size={20} />
        Nueva meta
      </Link>
      {active.length ? (
        <>
          <h2>En curso</h2>
          {active.map(item)}
        </>
      ) : (
        <p className="emptybill">Crea una meta y abona a tu ritmo.</p>
      )}
      {done.length > 0 && (
        <>
          <h2>Cumplidas</h2>
          {done.map(item)}
        </>
      )}
    </>
  );
}
function Form({ d, g, cancel }: Props & { g?: Goal; cancel?: () => void }) {
  const [name, rename] = useState(g?.name ?? "");
  const [target, set] = useState(g?.target ?? 0);
  const [deadline, choose] = useState(g?.deadline ?? "");
  const [created, setCreated] = useState("");
  const save = useSave();
  const min = g ? saved(g) : 0;
  if (created && d.goals?.some((x) => x.id === created))
    return <Navigate to={root + "/" + created} replace />;
  return (
    <>
      <Back title={g ? "Editar meta" : "Nueva meta"} to={root} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const next: Goal = {
            id: g?.id ?? crypto.randomUUID(),
            name: name.trim(),
            target,
            deadline,
            moves: g?.moves ?? [],
          };
          save(async () => {
            await saveGoal(d, next);
            if (cancel) cancel();
            else setCreated(next.id);
          });
        }}
      >
        <label>
          Nombre de la meta
          <input
            maxLength={50}
            required
            placeholder="Ej. Viaje"
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <Amount title="Monto objetivo" value={target} set={set} />
        {target < min && (
          <p className="late">
            Ya tienes {money(min)}. Retira la diferencia antes de reducir la
            meta.
          </p>
        )}
        <label>
          Fecha objetivo (opcional)
          <span className="date">
            {deadline ? displayDate(deadline) : "Sin fecha"}
            <input
              aria-label="Fecha objetivo"
              type="date"
              value={deadline}
              onChange={(e) => choose(e.target.value)}
            />
          </span>
        </label>
        {deadline && (
          <button type="button" className="text" onClick={() => choose("")}>
            Quitar fecha
          </button>
        )}
        <button
          className="primary"
          disabled={!target || target < min || !name.trim()}
        >
          Guardar meta
        </button>
        {cancel && (
          <button className="text wide" type="button" onClick={cancel}>
            Cancelar
          </button>
        )}
      </form>
    </>
  );
}
function Detail({ d, g }: Props & { g: Goal }) {
  const [mode, open] = useState("");
  const [value, set] = useState(0);
  const [place, choose] = useState(d.places.find((p) => p.active)!.id);
  const [category, setCat] = useState("Otros");
  const { amount, left } = status(g, today());
  const { total, byPlace } = balances(d);
  const free = available(
    total,
    savings(d),
    summary(calendar(d), today()).commitments,
  );
  const entry = d.entries.find((m) => m.id === g.expense);
  const save = useSave();
  const close = () => {
    open("");
    set(0);
  };
  if (mode === "edit") return <Form d={d} g={g} cancel={close} />;
  const add = mode === "add";
  const cap = add ? left : amount;
  return (
    <>
      <Back title="Detalle de meta" to={root} />
      <section className="panel goalItem">
        <Progress g={g} />
        {g.deadline && (
          <small>Fecha objetivo · {displayDate(g.deadline)}</small>
        )}
      </section>
      {entry ? (
        <>
          <p>
            Gasto de {money(entry.amount)} registrado el{" "}
            {displayDate(entry.date)} en {categoryFor(d, entry.category)?.name}{" "}
            desde {d.places.find((p) => p.id === entry.place)?.name}.
          </p>
          <button
            className="danger"
            onClick={() =>
              confirm(
                "¿Reabrir la meta? Se eliminará el gasto y se volverá a reservar el dinero.",
              ) && save(() => reopenGoal(d, g))
            }
          >
            Deshacer cumplimiento
          </button>
        </>
      ) : (
        <>
          {mode === "finish" ? (
            <>
              <h2>Registrar gasto</h2>
              <label>
                Gastar desde
                <select value={place} onChange={(e) => choose(e.target.value)}>
                  {d.places
                    .filter((p) => p.active)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {money(byPlace.get(p.id)!)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Categoría
                <select
                  value={category}
                  onChange={(e) => setCat(e.target.value)}
                >
                  <CategoryOptions d={d} />
                </select>
              </label>
              <p>
                Se registrará un gasto de {money(g.target)} hoy y se liberará el
                ahorro. Evita registrar la misma compra otra vez.
              </p>
              {byPlace.get(place)! < g.target && (
                <p className="late">Este lugar quedará con saldo negativo.</p>
              )}
              <button
                className="primary"
                onClick={() =>
                  save(async () => {
                    await finishGoal(d, g, place, category);
                    close();
                  })
                }
              >
                Confirmar gasto
              </button>
            </>
          ) : mode ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save(async () => {
                  await saveGoal(d, move(g, add ? value : -value, today()));
                  close();
                });
              }}
            >
              <Amount
                title={add ? "Monto a abonar" : "Monto a retirar"}
                value={value}
                set={set}
              />
              <button className="text" type="button" onClick={() => set(cap)}>
                {add ? "Abonar lo que falta" : "Retirar todo"} · {money(cap)}
              </button>
              <p>
                Disponible después del {add ? "abono" : "retiro"} ·{" "}
                {money(free + (add ? -value : value))}
              </p>
              {add && value > free && value > 0 && (
                <p className="late">Este abono supera tu disponible.</p>
              )}
              {value > cap && (
                <p className="late">El máximo es {money(cap)}.</p>
              )}
              <button className="primary" disabled={!value || value > cap}>
                {add ? "Confirmar abono" : "Confirmar retiro"}
              </button>
            </form>
          ) : (
            <>
              {left === 0 ? (
                <button className="primary" onClick={() => open("finish")}>
                  <Check size={18} />
                  Marcar como cumplida
                </button>
              ) : (
                <button className="primary" onClick={() => open("add")}>
                  <Plus size={18} />
                  Abonar
                </button>
              )}
              <div className="actions">
                <button disabled={!amount} onClick={() => open("withdraw")}>
                  Retirar
                </button>
                <button onClick={() => open("edit")}>Editar meta</button>
              </div>
            </>
          )}
          {mode && (
            <button className="text wide" onClick={close}>
              Cancelar
            </button>
          )}
        </>
      )}
      <h2>Abonos y retiros</h2>
      {!g.moves.length && (
        <p>
          Los abonos reservan dinero sin moverlo de lugar. Los retiros lo
          devuelven al disponible.
        </p>
      )}
      {[...g.moves].reverse().map((m, i) => (
        <div key={i} className="panel entry goalMove">
          <span className="icon">
            {m.amount > 0 ? (
              <ArrowDownLeft size={20} />
            ) : (
              <ArrowUpRight size={20} />
            )}
          </span>
          <div>
            {m.amount > 0 ? "Abono" : "Retiro"}
            <small>{displayDate(m.date)}</small>
          </div>
          <b>
            {m.amount > 0 ? "+" : ""}
            {money(m.amount)}
          </b>
        </div>
      ))}
      {!entry && !mode && (
        <button
          className="danger"
          onClick={() =>
            confirm(
              "¿Eliminar la meta y su historial? Se liberarán " +
                money(amount) +
                " sin registrar un gasto.",
            ) && save(() => deleteGoal(d, g), root)
          }
        >
          Eliminar meta
        </button>
      )}
    </>
  );
}
export function Report({ d }: Props) {
  const [selected, select] = usePageState("report", "");
  const [query, setQuery] = useSearchParams();
  const tabs = ["Resumen", "Comparar", "Calendario", "Cierre"];
  const active = query.get("tab") ?? "Resumen";
  const tab = tabs.includes(active) ? active : "Resumen";
  const setTab = (tab: string) => setQuery({ tab }, { replace: true });
  const date = selected || today().slice(0, 7) + "-01";
  const { income, expenses, net, groups } = monthly(d, date.slice(0, 7));
  return (
    <>
      <Back title="Resumen mensual" to="/" />
      <div className="spread month">
        <button
          aria-label="Mes anterior"
          onClick={() => select(dueDate(date, -1))}
        >
          <ChevronLeft />
        </button>
        <button onClick={() => select("")}>{monthName(date)}</button>
        <button
          aria-label="Mes siguiente"
          onClick={() => select(dueDate(date, 1))}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="tabs reports">
        {tabs.map((x) => (
          <button key={x} aria-pressed={tab === x} onClick={() => setTab(x)}>
            {x}
          </button>
        ))}
      </div>
      {tab !== "Resumen" ? (
        <Suspense fallback={<p>Cargando estadísticas…</p>}>
          <Insights tab={tab} date={date} d={d} select={select} />
        </Suspense>
      ) : (
        <>
          <section className="panel billinfo balanceMonth">
            <small>Balance del mes</small>
            <strong className={net < 0 ? "late" : ""}>{money(net)}</strong>
            <div>
              <div>
                <small>
                  <ArrowDownLeft size={15} />
                  Entró
                </small>
                <b className="green">{money(income)}</b>
              </div>
              <div>
                <small>
                  <ArrowUpRight size={15} />
                  Salió
                </small>
                <b>{money(expenses)}</b>
              </div>
            </div>
          </section>
          <h2>Gasto por categoría</h2>
          {!groups.length && (
            <p className="emptybill">No hay gastos registrados este mes.</p>
          )}
          {groups.map((group) => (
            <details key={date + group.category} className="panel breakdown">
              <summary>
                <span
                  className="reportLabel"
                  style={{ borderColor: categoryFor(d, group.category)?.color }}
                >
                  {categoryFor(d, group.category)?.name}
                </span>
                <b>{money(group.amount)}</b>
                <ChevronDown size={16} />
                <progress value={group.amount} max={expenses} />
              </summary>
              {group.items.map((m) => (
                <div className="billhead" key={m.id}>
                  <div>
                    {m.description ||
                      m.label ||
                      linked(d, m.id)?.bill.name ||
                      d.goals?.find((g) => g.expense === m.id)?.name ||
                      categoryFor(d, m.category)?.name}
                    <small>
                      {displayDate(m.date)} ·{" "}
                      {m.parts
                        ? paymentLabel(d, m.parts)
                        : m.kind === "Compra"
                          ? (m.cardLabel ?? "Crédito")
                          : d.places.find((p) => p.id === m.place)?.name}
                    </small>
                  </div>
                  <b>{money(m.amount)}</b>
                </div>
              ))}
            </details>
          ))}
          <p>
            El gasto incluye las compras con tarjeta por el total en la fecha de
            compra. Se excluyen pagos de tarjeta, traspasos, ajustes, apartados
            y abonos o retiros de metas.
          </p>
        </>
      )}
    </>
  );
}
