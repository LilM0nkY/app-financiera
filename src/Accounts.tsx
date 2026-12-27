import { useState } from "react";
import { Link, useNavigate, useParams, Navigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Check,
  Plus,
  CalendarClock,
  PiggyBank,
  ChevronDown,
} from "lucide-react";
import { balances, displayDate, money, today, type Data } from "./model";
import {
  summary,
  progress,
  occurrence,
  setPeriod,
  dueDate,
  suggestion,
  type Bill,
  type Due,
} from "./bills";
import { deleteBill, pay, saveBill, undo } from "./db";
import "./accounts.css";

import { calendar } from "./credit";
import { CalendarButton } from "./CalendarButton";
type Props = { d: Data };
const path = (r: Due) =>
  r.bill.id.startsWith("loan:")
    ? "/prestamos/" + r.bill.id.split(":")[1]
    : r.bill.id.startsWith("tc:")
      ? "/tarjeta/factura/" + r.bill.id.slice(3)
      : "/cuentas/" + r.bill.id + "/" + r.index;
const dateLabel = (r: Due) =>
  r.payment
    ? "Pagada"
    : r.date < today()
      ? "Atrasada"
      : r.date === today()
        ? "Vence hoy"
        : "Pendiente";
const monthTitle = (day: string) =>
  new Date(day + "T12:00:00").toLocaleDateString("es-CL", {
    month: "long",
    year: "numeric",
  });
export function Back({
  title,
  to = "/cuentas",
}: {
  title: string;
  to?: string;
}) {
  return (
    <header>
      <Link className="circle" aria-label="Volver" to={to}>
        <ChevronLeft />
      </Link>
      <h1>{title}</h1>
    </header>
  );
}
function DueRow({
  row: r,
  show = money,
}: {
  row: Due;
  show?: (n: number) => string;
}) {
  const late = !r.payment && r.date < today();
  return (
    <Link className="panel entry due" to={path(r)}>
      <span className={"icon " + (late ? "late" : r.payment ? "green" : "")}>
        {r.payment ? (
          <Check size={20} />
        ) : late ? (
          <CalendarClock size={20} />
        ) : (
          <CalendarDays size={20} />
        )}
      </span>
      <div>
        <strong>{r.bill.name}</strong>
        <small className={late ? "late" : ""}>
          {late
            ? "Atrasada · "
            : r.date === today() && !r.payment
              ? "Hoy · "
              : ""}
          {displayDate(r.date)}
          {r.bill.kind === "Cuotas"
            ? " · " + (r.index + 1) + "/" + r.bill.count
            : ""}
        </small>
        {!r.payment && r.reserved > 0 && (
          <small className="blue">Apartado {show(r.reserved)}</small>
        )}
      </div>
      <b>{show(r.amount)}</b>
    </Link>
  );
}
export function HomeAccounts({
  data,
  show,
}: {
  data: ReturnType<typeof summary>;
  show: (n: number) => string;
}) {
  const upcoming = data.pending.filter((r) => r.date >= today());
  const late = data.pending.filter((r) => r.date < today());
  return (
    <section>
      <div className="spread">
        <h2>Cuentas por pagar</h2>
        <Link className="text" to="/cuentas">
          Ver cuentas <ChevronRight size={15} />
        </Link>
      </div>
      <Link to="/cuentas" className="totals panel">
        <div>
          <small>Este mes</small>
          <strong>{show(data.monthTotal)}</strong>
        </div>
        <div>
          <small>Atrasadas</small>
          <strong className={data.overdue ? "late" : ""}>
            {show(data.overdue)}
          </strong>
        </div>
        <div>
          <small>Apartado</small>
          <strong className="blue">{show(data.reserved)}</strong>
        </div>
      </Link>
      {late.length > 0 && <DueRow row={late[0]} show={show} />}
      {upcoming.length > 0 && (
        <>
          <h3>Próximos vencimientos</h3>
          {upcoming.slice(0, 2).map((r) => (
            <DueRow key={path(r)} row={r} show={show} />
          ))}
        </>
      )}
      {!data.pending.length && (
        <Link className="text" to="/cuentas/nueva">
          <Plus size={16} />
          Agregar cuenta o cuotas
        </Link>
      )}
    </section>
  );
}
export function Accounts({ d }: Props) {
  const [tab, select] = useState("Pendientes");
  const [selectedMonth, setMonth] = useState("");
  const month = selectedMonth || today().slice(0, 7) + "-01";
  const all = summary(calendar(d), today(), month);
  const rows = all.rows.filter((r) =>
    tab === "Pagadas"
      ? r.payment
      : tab === "Apartados"
        ? !r.payment && r.reserved
        : !r.payment,
  );
  const visible =
    tab === "Pendientes"
      ? rows.filter((r) => r.date.startsWith(month.slice(0, 7)))
      : tab === "Pagadas"
        ? [...rows].reverse()
        : rows;
  const previous =
    tab === "Pendientes" && month.slice(0, 7) === today().slice(0, 7)
      ? rows.filter((r) => r.date < month)
      : [];
  const next =
    tab === "Pendientes"
      ? rows.find((r) => r.date.slice(0, 7) > month.slice(0, 7))
      : null;
  return (
    <>
      <Back title="Cuentas por pagar" to="/" />
      <Link className="primary" to="/cuentas/nueva">
        <Plus size={20} />
        Agregar cuenta o cuotas
      </Link>
      <div className="tabs billtabs">
        {["Pendientes", "Apartados", "Pagadas"].map((t) => (
          <button aria-pressed={tab === t} key={t} onClick={() => select(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === "Pendientes" && (
        <>
          <div className="spread month">
            <button
              aria-label="Mes anterior"
              onClick={() => setMonth(dueDate(month, -1))}
            >
              <ChevronLeft />
            </button>
            <button onClick={() => setMonth(today().slice(0, 7) + "-01")}>
              {monthTitle(month)}
            </button>
            <button
              aria-label="Mes siguiente"
              onClick={() => setMonth(dueDate(month, 1))}
            >
              <ChevronRight />
            </button>
          </div>
          <section className="panel billinfo">
            <small>Por pagar en {monthTitle(month)}</small>
            <strong>{money(visible.reduce((s, r) => s + r.amount, 0))}</strong>
            <small>
              Incluye los vencimientos atrasados del mismo mes. El disponible ya
              considera tus apartados.
            </small>
          </section>
        </>
      )}
      {tab === "Apartados" && (
        <section className="panel billinfo">
          <small>Total reservado</small>
          <strong>{money(all.reserved)}</strong>
          <small>
            Para reservar dinero, elige una cuenta pendiente y toca Apartar.
          </small>
        </section>
      )}
      {previous.length > 0 && (
        <>
          <h3>Atrasadas de meses anteriores</h3>
          {previous.map((r) => (
            <DueRow key={path(r)} row={r} />
          ))}
        </>
      )}
      {tab === "Pendientes" && <h3>Vencimientos del mes</h3>}
      {visible.map((r) => (
        <DueRow key={path(r)} row={r} />
      ))}
      {!visible.length && (
        <p className="emptybill">
          {tab === "Pendientes"
            ? "Sin pagos pendientes para este mes."
            : tab === "Pagadas"
              ? "Aún no registras pagos."
              : "Aún no tienes apartados."}
        </p>
      )}
      {next && (
        <>
          <h3>Siguiente vencimiento</h3>
          <DueRow row={next} />
        </>
      )}
      {tab === "Pendientes" && d.bills.length > 0 && (
        <>
          <h2>Mis cuentas y cuotas</h2>
          {d.bills.map((b) => {
            const { paid, remaining } = progress(b);
            const r =
              rows.find((x) => x.bill.id === b.id) ??
              occurrence(b, (b.count ?? 1) - 1);
            return (
              <Link key={b.id} to={path(r)} className="panel entry plan">
                <div>
                  {b.name}
                  <small>
                    {b.kind === "Cuotas"
                      ? paid +
                        " de " +
                        b.count +
                        " pagadas · Faltan " +
                        money(remaining)
                      : b.kind +
                        (b.count !== null && paid === b.count
                          ? " · Finalizada"
                          : " · " + displayDate(r.date))}
                  </small>
                </div>
                <ChevronRight size={18} />
              </Link>
            );
          })}
        </>
      )}
    </>
  );
}
export function Amount({
  title,
  value,
  set,
}: {
  title: string;
  value: number;
  set: (n: number) => void;
}) {
  return (
    <label>
      {title}
      <input
        placeholder="$0"
        inputMode="numeric"
        value={value ? money(value) : ""}
        onChange={(e) =>
          set(Number(e.target.value.replace(/\D/g, "").slice(0, 15)))
        }
      />
    </label>
  );
}
export function useSave() {
  const nav = useNavigate();
  return async (fn: () => Promise<unknown>, to?: string) => {
    try {
      await fn();
      if (to) nav(to, { replace: true });
    } catch (e) {
      alert(e instanceof Error ? e.message : "No se pudo guardar.");
    }
  };
}
export function NewBill({ d }: Props) {
  const [kind, choose] = useState<Bill["kind"]>("Única");
  const [name, rename] = useState("");
  const [amount, set] = useState(0);
  const [first, setDate] = useState(today());
  const [count, setCount] = useState("3");
  const save = useSave();
  const installments = kind === "Cuotas";
  const [created, setCreated] = useState("");
  if (created && d.bills.some((b) => b.id === created))
    return <Navigate replace to={"/cuentas/" + created + "/0"} />;
  return (
    <>
      <Back title="Nueva cuenta" />
      <div className="tabs">
        {(["Única", "Mensual", "Cuotas"] as const).map((k) => (
          <button key={k} aria-pressed={k === kind} onClick={() => choose(k)}>
            {k}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const bill: Bill = {
            id: crypto.randomUUID(),
            kind,
            name: name.trim(),
            amount,
            first,
            count: installments ? Number(count) : kind === "Única" ? 1 : null,
            periods: {},
          };
          save(async () => {
            await saveBill(d, bill);
            setCreated(bill.id);
          });
        }}
      >
        <label>
          Nombre
          <input
            required
            placeholder="Ej. Internet"
            maxLength={50}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <Amount
          title={installments ? "Valor de cada cuota" : "Monto"}
          value={amount}
          set={set}
        />
        {installments && (
          <label>
            Cantidad de cuotas
            <input
              required
              type="number"
              inputMode="numeric"
              min="1"
              max="1200"
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </label>
        )}
        <label>
          {kind === "Única" ? "Vencimiento" : "Primer vencimiento"}
          <span className="date">
            {displayDate(first) || "Elegir fecha"}
            <input
              type="date"
              required
              value={first}
              onChange={(e) => setDate(e.target.value)}
            />
          </span>
        </label>
        {installments && +count > 0 && +count <= 1200 && first && (
          <p>
            Total {money(amount * Number(count))} · Última cuota el{" "}
            {displayDate(dueDate(first, Number(count) - 1))}
          </p>
        )}
        {kind === "Mensual" && (
          <p>
            Se repite cada mes. Puedes cambiar el monto de un mes sin modificar
            los demás.
          </p>
        )}
        <button className="primary" disabled={!name.trim() || !amount}>
          Guardar cuenta
        </button>
      </form>
    </>
  );
}
export function Details({ d }: Props) {
  const { bill, index } = useParams();
  const b = d.bills.find((b) => b.id === bill);
  if (!b || !index || !/^\d+$/.test(index) || +index >= (b.count ?? 120000))
    return <Navigate to="/cuentas" replace />;
  return (
    <PeriodView key={bill + "-" + index} d={d} r={occurrence(b, +index)} />
  );
}
function PeriodView({ d, r }: Props & { r: Due }) {
  const { bill: b, index: i } = r;
  const [mode, open] = useState("");
  const [value, set] = useState(0);
  const [place, choose] = useState(d.places.find((p) => p.active)!.id);
  const [date, setDate] = useState(today());
  const save = useSave();
  const { paid, remaining } = progress(b);
  const { byPlace } = balances(d);
  const entry = d.entries.find((m) => m.id === r.payment);
  const next = b.count === null || i + 1 < b.count;
  const when = (offset: number) => path(occurrence(b, i + offset));
  function changeAmount(reserve: boolean) {
    const amount = reserve ? r.amount : value;
    const reserved = reserve ? value : Math.min(value, r.reserved);
    if (
      !reserve &&
      reserved < r.reserved &&
      !confirm("El apartado se reducirá a " + money(reserved) + ". ¿Continuar?")
    )
      return;
    save(async () => {
      await saveBill(d, setPeriod(r, { amount, reserved }));
      open("");
    });
  }
  return (
    <>
      <Back title="Detalle de cuenta" />
      <section className="panel billinfo">
        <div className="billhead">
          <small>
            {b.kind === "Cuotas"
              ? "Cuota " + (i + 1) + " de " + b.count
              : b.kind}
          </small>
          <small
            className={entry ? "green" : r.date < today() ? "late" : "blue"}
          >
            {dateLabel(r)}
          </small>
        </div>
        <h2>{b.name}</h2>
        <strong>{money(r.amount)}</strong>
        <small>Vencimiento · {displayDate(r.date)}</small>
        {b.kind === "Cuotas" && (
          <>
            <progress value={paid} max={b.count!} />
            <small>
              {paid} de {b.count} pagadas · Faltan {money(remaining)}
            </small>
          </>
        )}
      </section>
      {!entry && (
        <CalendarButton
          id={b.id + "-" + i}
          name={
            b.name +
            (b.kind === "Cuotas"
              ? " · Cuota " + (i + 1) + " de " + b.count
              : "")
          }
          date={r.date}
        />
      )}
      {b.kind !== "Única" && (
        <div className="actions">
          {i > 0 && (
            <Link to={when(-1)}>
              <ChevronLeft size={16} />
              Anterior
            </Link>
          )}
          {next && (
            <Link to={when(1)}>
              Siguiente
              <ChevronRight size={16} />
            </Link>
          )}
        </div>
      )}
      {entry ? (
        <>
          <p>
            Pagada el {displayDate(entry.date)} desde{" "}
            {d.places.find((p) => p.id === entry.place)?.name}. El gasto ya está
            registrado.
          </p>
          <button
            className="danger"
            onClick={() =>
              confirm(
                "¿Deshacer el pago? Se eliminará el gasto y volverá el apartado anterior.",
              ) && save(() => undo(d, r), "/cuentas")
            }
          >
            Deshacer pago
          </button>
        </>
      ) : (
        <>
          <div className="spread">
            <h2>Apartado</h2>
            <button
              className="text"
              onClick={() => {
                set(r.reserved);
                open("reserve");
              }}
            >
              <PiggyBank size={18} />
              {r.reserved ? "Modificar" : "Apartar"}
            </button>
          </div>
          <section className="panel reserve">
            <div className="billhead">
              <b>{money(r.reserved)}</b>
              <small>de {money(r.amount)}</small>
            </div>
            <progress value={r.reserved} max={r.amount} />
            <small>
              {r.reserved === r.amount
                ? "Monto cubierto"
                : r.date.slice(0, 7) <= today().slice(0, 7)
                  ? "Falta juntar " + money(r.amount - r.reserved)
                  : "Sugerencia mensual · " +
                    money(suggestion(r, today())) +
                    " desde este mes"}
            </small>
          </section>
          {mode === "pay" ? (
            <>
              <h2>Registrar pago</h2>
              <label>
                Pagar desde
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
                Fecha de pago
                <span className="date">
                  {displayDate(date)}
                  <input
                    type="date"
                    value={date}
                    max={today()}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </span>
              </label>
              <p>
                Se registrará un gasto de {money(r.amount)} y se liberará el
                apartado.
                {byPlace.get(place)! < r.amount &&
                  " El lugar quedará con saldo negativo."}
              </p>
              <button
                className="primary"
                disabled={!date || date > today()}
                onClick={() => save(() => pay(d, r, place, date), "/cuentas")}
              >
                Confirmar pago
              </button>
            </>
          ) : mode ? (
            <>
              <Amount
                title={
                  mode === "reserve"
                    ? "Total a dejar apartado"
                    : "Monto de este vencimiento"
                }
                value={value}
                set={set}
              />
              {mode === "reserve" ? (
                <p>
                  {value > r.amount
                    ? "El apartado supera el monto de la cuenta."
                    : "Indica el total reservado para este vencimiento. Usa cero para liberarlo."}
                </p>
              ) : (
                <p>El cambio solo se aplica a este vencimiento.</p>
              )}
              <button
                className="primary"
                disabled={mode === "reserve" ? value > r.amount : !value}
                onClick={() => changeAmount(mode === "reserve")}
              >
                {mode === "reserve" ? "Guardar apartado" : "Guardar monto"}
              </button>
            </>
          ) : (
            <>
              <button className="primary" onClick={() => open("pay")}>
                Pagar {money(r.amount)}
              </button>
              <button
                className="text wide"
                onClick={() => {
                  set(r.amount);
                  open("edit");
                }}
              >
                Editar monto
              </button>
            </>
          )}
          {mode && (
            <button className="text wide" onClick={() => open("")}>
              Cancelar
            </button>
          )}
        </>
      )}
      <details>
        <summary>
          Administrar cuenta <ChevronDown size={18} />
        </summary>
        <small>Primer vencimiento · {displayDate(b.first)}</small>
        {paid === 0 && (
          <button
            className="danger"
            onClick={() =>
              confirm(
                "¿Eliminar toda la cuenta, sus vencimientos y sus apartados?",
              ) && save(() => deleteBill(d, b), "/cuentas")
            }
          >
            Eliminar cuenta
          </button>
        )}
        {b.kind === "Mensual" && next && (
          <button
            className="danger"
            onClick={() => {
              if (
                Object.entries(b.periods).some(
                  ([key, p]) => +key > i && p.payment,
                )
              )
                return alert("Ya hay pagos posteriores a esta fecha.");
              if (
                confirm(
                  "¿Dejar este vencimiento como el último y liberar los apartados posteriores?",
                )
              )
                save(
                  () =>
                    saveBill(d, {
                      ...b,
                      count: i + 1,
                      periods: Object.fromEntries(
                        Object.entries(b.periods).filter(([key]) => +key <= i),
                      ),
                    }),
                  "/cuentas",
                );
            }}
          >
            Terminar después de este mes
          </button>
        )}
        {paid > 0 && (
          <small>Para eliminar la cuenta, deshaz sus pagos primero.</small>
        )}
      </details>
    </>
  );
}
