import { Expenses, ExpenseSimulator } from "./Expenses";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ChevronRight,
  ChevronLeft,
  Plus,
  CalendarRange,
  ArrowUpRight,
  ArrowDownLeft,
  Repeat2,
  TriangleAlert,
  Copy,
} from "lucide-react";
import { Back, Amount, useSave } from "./Accounts";
import { Badge } from "./Personalize";
import { labels, categoryFor } from "./personal";
import { savePlan } from "./db";
import { dueDate } from "./bills";
import { money, displayDate, today, type Data } from "./model";
import {
  addDays,
  budgetRows,
  copyPrevious,
  daily,
  emptyPlan,
  frequencies,
  nextIncome,
  projection,
  planningActive,
  scheduled,
  type Income,
  type Budget,
} from "./planning";
import "./planner.css";
type Props = { d: Data };
const monthName = (month: string) =>
  new Date(month + "-01T12:00:00").toLocaleDateString("es-CL", {
    month: "long",
    year: "numeric",
  });
export function DailyHome({
  d,
  show,
}: Props & { show: (n: number) => string }) {
  const info = daily(d, today());
  return (
    <Link
      className={
        "dailyHome panel" + (show(info.amount).length > 10 ? " longDaily" : "")
      }
      to="/plan"
    >
      <span className="icon">
        <CalendarRange size={20} />
      </span>
      <div>
        <strong>Planificación</strong>
        <small>Gasto diario disponible</small>
      </div>
      <b>{show(info.amount)}</b>
      <ChevronRight size={17} />
    </Link>
  );
}
export function Planner({ d }: Props) {
  const { tab } = useParams();
  const info = daily(d, today());
  const [explain, toggle] = useState(false);
  if (tab === "simular") return <ExpenseSimulator d={d} />;
  return (
    <>
      <Back title="Planificación" to="/" />
      {planningActive(d, today()) && (
        <section className="dailyPanel panel">
          <small>Gasto diario disponible</small>
          <div className="billhead">
            <strong>{money(info.amount)}</strong>
            <button
              className="text"
              onClick={() => toggle(!explain)}
              aria-expanded={explain}
            >
              {explain ? "Ocultar" : "Ver cálculo"}
            </button>
          </div>
          <small>
            Hasta el {displayDate(info.end)} · {info.days}{" "}
            {info.days === 1 ? "día" : "días"}, incluido hoy
          </small>
          {info.pool < 0 && (
            <p className="late">
              Faltan {money(-info.pool)} para cubrir los compromisos.
            </p>
          )}
          {explain && (
            <div className="calculation">
              <small>Disponible actual · {money(info.current)}</small>
              {info.planned > 0 && (
                <small>Gastos previstos · {money(info.planned)}</small>
              )}
              {info.extra > 0 && (
                <small>
                  Pagos adicionales antes del ingreso · {money(info.extra)}
                </small>
              )}
              <p>
                Se reparten {money(Math.max(0, info.pool))} entre {info.days}{" "}
                {info.days === 1 ? "día" : "días"}, redondeando hacia abajo. Los
                límites por categoría no reservan dinero.
              </p>
            </div>
          )}
          <Link to="/plan/ingresos">
            {info.next
              ? "Próximo ingreso · " + displayDate(info.next.date)
              : "Programar un ingreso"}
            <ChevronRight size={16} />
          </Link>
        </section>
      )}
      <div className="tabs planTabs">
        {[
          ["gastos", "Gastos"],
          ["presupuestos", "Presupuestos"],
          ["ingresos", "Ingresos"],
          ["proyeccion", "Proyección"],
        ].map(([key, title]) => (
          <Link
            key={key}
            to={"/plan/" + key}
            aria-current={(tab ?? "gastos") === key ? "page" : undefined}
          >
            {title}
          </Link>
        ))}
      </div>
      {!tab || tab === "gastos" ? (
        <Expenses d={d} />
      ) : tab === "ingresos" ? (
        <Incomes d={d} />
      ) : tab === "proyeccion" ? (
        <Forecast d={d} />
      ) : (
        <Budgets d={d} />
      )}
    </>
  );
}
function Budgets({ d }: Props) {
  const [selected, select] = useState("");
  const month = selected || today().slice(0, 7);
  const plan = d.plan ?? emptyPlan();
  const rows = budgetRows(d, month);
  const free = labels(d).filter(
    (c) => c.active && !rows.some((r) => r.category === c.id),
  );
  const copied = copyPrevious(d, month);
  const [edit, setEdit] = useState<Budget>();
  const save = useSave();
  const shift = (n: number) => select(dueDate(month + "-01", n).slice(0, 7));
  const total = rows.reduce((s, r) => s + r.limit, 0);
  const spent = rows.reduce((s, r) => s + r.used, 0);
  if (edit) {
    const existing = rows.some((r) => r.category === edit.category);
    function commit(item: Budget, remove = false) {
      const budgets = plan.budgets.filter(
        (b) => b.month !== item.month || b.category !== item.category,
      );
      if (!remove) budgets.push(item);
      save(async () => {
        await savePlan(d, { ...plan, budgets });
        setEdit(undefined);
      });
    }
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          commit(edit);
        }}
      >
        <h2>{existing ? "Editar límite" : "Nuevo presupuesto"}</h2>
        <p>Solo para {monthName(edit.month)}. No modifica tu saldo.</p>
        <label>
          Categoría
          <select
            value={edit.category}
            disabled={existing}
            onChange={(e) => setEdit({ ...edit, category: e.target.value })}
          >
            {(existing ? [categoryFor(d, edit.category)!] : free).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <Amount
          title="Límite mensual"
          value={edit.limit}
          set={(limit) => setEdit({ ...edit, limit })}
        />
        <button className="primary" disabled={!edit.limit}>
          Guardar presupuesto
        </button>
        <button
          type="button"
          className="text wide"
          onClick={() => setEdit(undefined)}
        >
          Cancelar
        </button>
        {existing && (
          <button
            type="button"
            className="danger"
            onClick={() =>
              confirm(
                "¿Quitar el límite de este mes? Los movimientos se conservan.",
              ) && commit(edit, true)
            }
          >
            Eliminar presupuesto
          </button>
        )}
      </form>
    );
  }
  return (
    <>
      <div className="spread month">
        <button aria-label="Mes anterior" onClick={() => shift(-1)}>
          <ChevronLeft />
        </button>
        <button onClick={() => select("")}>{monthName(month)}</button>
        <button aria-label="Mes siguiente" onClick={() => shift(1)}>
          <ChevronRight />
        </button>
      </div>
      {rows.length > 0 && (
        <p className="limitTotal">
          Gastado en categorías con límite
          <br />
          <b>
            {money(spent)} de {money(total)}
          </b>
        </p>
      )}
      {rows.map((r) => {
        const c = categoryFor(d, r.category)!;
        return (
          <button
            key={r.category}
            className={"budget panel " + r.level + "Bar"}
            onClick={() =>
              setEdit({ category: r.category, limit: r.limit, month })
            }
          >
            <span className="billhead">
              <Badge c={c} />
              <span>{c.name}</span>
              <b>{r.percent}%</b>
            </span>
            <progress max={r.limit} value={Math.min(r.limit, r.used)} />
            <span className="billhead">
              <small>
                {money(r.used)} de {money(r.limit)}
              </small>
              <small>
                {r.left < 0 ? "Exceso " : "Quedan "}
                {money(Math.abs(r.left))}
              </small>
            </span>
          </button>
        );
      })}
      {!rows.length && (
        <p className="emptybill">
          Define cuánto quieres gastar por categoría este mes.
        </p>
      )}
      {free.length > 0 && (
        <button
          className="primary"
          onClick={() => setEdit({ category: free[0].id, month, limit: 0 })}
        >
          <Plus size={19} />
          Agregar presupuesto
        </button>
      )}
      {copied.budgets.length > plan.budgets.length && (
        <button
          className="text wide"
          onClick={() => save(() => savePlan(d, copied))}
        >
          <Copy size={16} />
          Copiar límites faltantes del mes anterior
        </button>
      )}
      {rows.length > 0 && (
        <p>
          Los límites incluyen las compras con tarjeta en su fecha de compra. El
          indicador cambia a amarillo al 70% y a rojo al 90%.
        </p>
      )}
    </>
  );
}
function Incomes({ d }: Props) {
  const plan = d.plan ?? emptyPlan();
  const [edit, setEdit] = useState<Income>();
  const save = useSave();
  function update(item: Income, remove = false) {
    const incomes = plan.incomes.filter((r) => r.id !== item.id);
    if (!remove) incomes.push(item);
    save(async () => {
      await savePlan(d, { ...plan, incomes });
      setEdit(undefined);
    });
  }
  if (edit) {
    const existing = plan.incomes.find((r) => r.id === edit.id);
    const dates =
      edit.active &&
      edit.first &&
      edit.first >= "1900-01-01" &&
      edit.first <= today()
        ? scheduled(edit, edit.through, today())
        : [];
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (
            dates.length &&
            !confirm(
              "Se registrarán " +
                dates.length +
                " ingresos por un total de " +
                money(dates.length * edit.amount) +
                ". Comprueba que no los hayas ingresado manualmente. ¿Continuar?",
            )
          )
            return;
          update({ ...edit, name: edit.name.trim() });
        }}
      >
        <h2>
          {existing ? "Editar ingreso recurrente" : "Nuevo ingreso recurrente"}
        </h2>
        <label>
          Nombre del ingreso
          <input
            required
            maxLength={50}
            placeholder="Ej. Sueldo"
            value={edit.name}
            onChange={(e) => setEdit({ ...edit, name: e.target.value })}
          />
        </label>
        <Amount
          title="Monto del ingreso"
          value={edit.amount}
          set={(amount) => setEdit({ ...edit, amount })}
        />
        <label>
          Frecuencia
          <select
            value={edit.frequency}
            onChange={(e) =>
              setEdit({
                ...edit,
                frequency: e.target.value as Income["frequency"],
              })
            }
          >
            {frequencies.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          Primera fecha
          <span className="date">
            {displayDate(edit.first) || "Selecciona la fecha"}
            <input
              aria-label="Primera fecha"
              type="date"
              min="1900-01-01"
              max="9998-12-31"
              required
              value={edit.first}
              onChange={(e) => setEdit({ ...edit, first: e.target.value })}
            />
          </span>
        </label>
        <label>
          Lugar
          <select
            value={edit.place}
            onChange={(e) => setEdit({ ...edit, place: e.target.value })}
          >
            {d.places
              .filter((p) => p.active || p.id === edit.place)
              .map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                  {!p.active ? " (archivado)" : ""}
                </option>
              ))}
          </select>
        </label>

        <p>
          {edit.through
            ? "Los cambios se aplican después del " +
              displayDate(edit.through) +
              ". "
            : ""}
          Los ingresos se anotarán automáticamente al abrir la app. No se
          comprueban depósitos bancarios.
        </p>
        <button
          className="primary"
          disabled={!edit.name.trim() || !edit.amount || !edit.first}
        >
          Guardar ingreso
        </button>
        <button
          type="button"
          className="text wide"
          onClick={() => setEdit(undefined)}
        >
          Cancelar
        </button>
        {existing && (
          <button
            type="button"
            className="danger"
            onClick={() =>
              confirm(
                "¿Eliminar la programación? Se conservarán los ingresos ya registrados.",
              ) && update(existing, true)
            }
          >
            Eliminar programación
          </button>
        )}
      </form>
    );
  }
  return (
    <>
      <h2>Ingresos recurrentes</h2>
      {plan.incomes.map((r) => {
        const next = nextIncome(r, r.through > today() ? r.through : today());
        return (
          <section key={r.id} className="panel recurring">
            <div className="billhead">
              <strong>{r.name}</strong>
              <b className="green">{money(r.amount)}</b>
            </div>
            <small>
              {r.frequency} · {d.places.find((p) => p.id === r.place)?.name}
            </small>
            <small>
              {r.active ? "Próximo · " + displayDate(next) : "En pausa"}
            </small>
            <div className="actions">
              <button onClick={() => setEdit(r)}>Editar</button>
              <button
                onClick={() =>
                  update({
                    ...r,
                    active: !r.active,
                    through: r.active
                      ? r.through
                      : [r.through, addDays(today(), -1)].sort().pop()!,
                  })
                }
              >
                {r.active ? "Pausar" : "Reanudar"}
              </button>
            </div>
          </section>
        );
      })}
      {!plan.incomes.length && (
        <p className="emptybill">
          Programa un sueldo u otro ingreso para calcular cuánto gastar hasta el
          próximo depósito.
        </p>
      )}
      <button
        className="primary"
        onClick={() =>
          setEdit({
            id: crypto.randomUUID(),
            name: "",
            amount: 0,
            frequency: "Mensual",
            place: d.places.find((p) => p.active)!.id,
            first: today(),
            through: "",
            active: true,
          })
        }
      >
        <Repeat2 size={18} />
        Programar ingreso
      </button>
      <p>
        Los ingresos se registran en Historial cuando llega la fecha o al volver
        a abrir la app. Puedes corregirlos allí. Al reanudar se omiten los días
        de pausa anteriores a hoy.
      </p>
    </>
  );
}
function Forecast({ d }: Props) {
  const [days, set] = useState(30);
  const day = today(),
    end = addDays(day, days);
  const f = projection(d, day, end);
  return (
    <>
      <div className="spread forecastHead">
        <h2>Saldo proyectado</h2>
        <select
          aria-label="Horizonte"
          value={days}
          onChange={(e) => set(+e.target.value)}
        >
          {[7, 30, 60, 90, 180, 365].map((n) => (
            <option key={n} value={n}>
              {n} días
            </option>
          ))}
        </select>
      </div>
      <section className="panel billinfo">
        <small>Al {displayDate(end)}</small>
        <strong className={f.total < 0 ? "late" : ""}>{money(f.total)}</strong>
        <div className="billhead">
          <small>Ingresos previstos</small>
          <b className="green">+{money(f.income)}</b>
        </div>
        <div className="billhead">
          <small>Pagos y gastos previstos</small>
          <b>{money(-f.expenses)}</b>
        </div>
      </section>
      {f.negative && (
        <p className="late">
          <TriangleAlert size={15} /> Saldo negativo previsto desde el{" "}
          {displayDate(f.negative)}.
        </p>
      )}
      <p>
        Parte del saldo total. Incluye atrasos, cuentas, cuotas, facturas e
        ingresos programados. Los presupuestos y ahorros no se restan. Incluye
        los gastos previstos cuando la planificación está activa.
      </p>
      <div className="billhead projectionStart">
        <strong>Saldo actual</strong>
        <b>{money(f.start)}</b>
      </div>
      {f.rows.map((r, i) => (
        <div className="panel entry projected" key={i}>
          <span className={"icon " + (r.amount > 0 ? "green" : "")}>
            {r.amount > 0 ? (
              <ArrowDownLeft size={19} />
            ) : (
              <ArrowUpRight size={19} />
            )}
          </span>
          <div>
            {r.name}
            <small className={r.late ? "late" : ""}>
              {r.late ? "Atraso · " : ""}
              {displayDate(r.date)}
            </small>
          </div>
          <div>
            <b className={r.amount > 0 ? "green" : ""}>
              {r.amount > 0 ? "+" : ""}
              {money(r.amount)}
            </b>
            <small>Saldo {money(r.balance)}</small>
          </div>
        </div>
      ))}
      {!f.rows.length && (
        <p className="emptybill">
          Sin movimientos programados para este período.
        </p>
      )}
    </>
  );
}
