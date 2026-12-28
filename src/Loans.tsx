import { RegisterSimulation } from "./RegisterSimulation";
import { cardKey } from "./payments";
import { useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Plus, ChevronRight, HandCoins } from "lucide-react";
import { Amount, Back, useSave } from "./Accounts";
import { CalendarButton } from "./CalendarButton";
import { money, displayDate, balances, today, type Data } from "./model";
import { cardName, cards, cardPath, loanStatus, type Loan } from "./debts";
import { simulate, type Card } from "./credit";
import { saveDebts } from "./db";
import "./loans.css";
type Props = { d: Data };
function DateInput({
  label,
  value,
  set,
  max,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
  max?: string;
}) {
  return (
    <label>
      {label}
      <span className="date">
        {displayDate(value) || "Elegir fecha"}
        <input
          required
          aria-label={label}
          type="date"
          max={max}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </span>
    </label>
  );
}
function Count({ value, set }: { value: string; set: (s: string) => void }) {
  return (
    <label>
      Cuotas
      <input
        required
        inputMode="numeric"
        type="number"
        min="1"
        max="1200"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export function Simulator({ d, initial }: Props & { initial: Card }) {
  const [id, select] = useState(initial.id ?? "");
  const [price, set] = useState(0);
  const [cost, fee] = useState(0);
  const [count, change] = useState("3");
  const [date, choose] = useState(today());
  const c = cards(d).find((x) => (x.id ?? "") === id) ?? initial;
  const result =
    date &&
    price &&
    +count > 0 &&
    +count <= 1200 &&
    Number.isInteger(+count) &&
    +count <= price + cost
      ? simulate(c, date, price, cost, +count)
      : null;
  return (
    <>
      <Back title="Simular cuotas" to={cardPath(c)} />
      <label>
        Tarjeta
        <select value={id} onChange={(e) => select(e.target.value)}>
          {cards(d).map((x) => (
            <option key={cardPath(x)} value={x.id ?? ""}>
              {cardName(x)}
            </option>
          ))}
        </select>
      </label>
      <Amount title="Precio al contado" value={price} set={set} />
      <Amount title="Intereses y comisiones totales" value={cost} set={fee} />
      <div className="cutFields">
        <Count value={count} set={change} />
        <DateInput label="Fecha de compra" value={date} set={choose} />
      </div>
      <p>
        Usa el costo adicional total que te informaron o deja cero. La compra
        solo se registra al confirmar.
      </p>
      {result ? (
        <>
          <section className="panel billinfo simulation">
            <small>Total a pagar</small>
            <strong>{money(result.total)}</strong>
            <div className="billhead">
              <small>Primera cuota</small>
              <b>{money(result.schedule[0].installment)}</b>
            </div>
            <div className="billhead">
              <small>Cupo restante</small>
              <b className={result.free < 0 ? "late" : "green"}>
                {money(result.free)}
              </b>
            </div>
          </section>
          {result.free < 0 && (
            <p className="late">Superarías el cupo en {money(-result.free)}.</p>
          )}
          <RegisterSimulation
            d={d}
            amount={result.total}
            date={date}
            parts={[{ key: cardKey(c), amount: result.total, count: +count }]}
            destination={cardPath(c)}
          />
          <h2>Impacto por factura</h2>
          {result.schedule.map((r, i) => (
            <section className="panel loanRow" key={r.close}>
              <div className="billhead">
                <b>
                  Cuota {i + 1} de {count}
                </b>
                <b className="blue">{money(r.installment)}</b>
              </div>
              <small>
                Cierre {displayDate(r.close)} · Pago {displayDate(r.due)}
              </small>
              <small>
                Saldo pendiente {money(r.before)} → {money(r.after)}
              </small>
              {r.locked && (
                <small className="late">
                  Cierre con pagos o correcciones. El cálculo es orientativo.
                </small>
              )}
            </section>
          ))}
        </>
      ) : (
        <p className="emptybill">
          Ingresa el precio y una cantidad válida de cuotas.
        </p>
      )}
    </>
  );
}
const root = "/prestamos";
const loans = (d: Data) => d.debts?.loans ?? [];
function store(d: Data, l: Loan, remove = false) {
  const list = loans(d).filter((x) => x.id !== l.id);
  if (!remove) list.push(l);
  return saveDebts(d, { cards: d.debts?.cards ?? [], loans: list });
}
export function LoanHome({ d, show }: Props & { show: (n: number) => string }) {
  const sum = (k: Loan["direction"]) =>
    loans(d)
      .filter((x) => x.direction === k)
      .reduce((s, x) => s + loanStatus(x).left, 0);
  return (
    <Link className="panel entry loanHome" to={root}>
      <span className="icon">
        <HandCoins size={20} />
      </span>
      <div>
        <strong>Préstamos</strong>
        <small>
          {loans(d).length
            ? "Debo " +
              show(sum("Debo")) +
              " · Me deben " +
              show(sum("Me deben"))
            : "Dinero prestado y recibido"}
        </small>
      </div>
      <ChevronRight size={16} />
    </Link>
  );
}
export function Loans({ d }: Props) {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tipo") === "cobro" ? "Me deben" : "Debo";
  const set = (k: Loan["direction"]) =>
    setParams(k === "Debo" ? {} : { tipo: "cobro" }, { replace: true });
  if (id === "nuevo") return <NewLoan d={d} />;
  const l = loans(d).find((x) => x.id === id);
  if (id)
    return l ? (
      <LoanDetail key={l.id} d={d} l={l} />
    ) : (
      <Navigate replace to={root} />
    );
  const list = loans(d).filter((x) => x.direction === tab);
  const left = list.reduce((a, x) => a + loanStatus(x).left, 0);
  return (
    <>
      <Back title="Préstamos" to="/" />
      <div className="tabs">
        {(["Debo", "Me deben"] as const).map((k) => (
          <button key={k} aria-pressed={tab === k} onClick={() => set(k)}>
            {k}
          </button>
        ))}
      </div>
      <section className="panel billinfo">
        <small>
          {tab === "Debo" ? "Pendiente de pago" : "Pendiente de cobro"}
        </small>
        <strong>{money(left)}</strong>
      </section>
      <Link
        className="primary"
        to={root + "/nuevo?tipo=" + (tab === "Debo" ? "debo" : "cobro")}
      >
        <Plus size={18} />
        Nuevo préstamo
      </Link>
      <h2>{tab === "Debo" ? "Por pagar" : "Por cobrar"}</h2>
      {list.length ? (
        list.map((x) => {
          const info = loanStatus(x);
          return (
            <Link to={root + "/" + x.id} className="panel entry" key={x.id}>
              <div>
                {x.name}
                <small>
                  {info.next
                    ? "Próximo · " + displayDate(info.next.date)
                    : "Saldado"}
                </small>
              </div>
              <b>{money(info.left)}</b>
              <ChevronRight size={17} />
            </Link>
          );
        })
      ) : (
        <p className="emptybill">Sin préstamos en esta sección.</p>
      )}
    </>
  );
}
function Places({
  d,
  value,
  set,
}: Props & { value: string; set: (id: string) => void }) {
  const { byPlace } = balances(d);
  return (
    <label>
      Lugar
      <select value={value} onChange={(e) => set(e.target.value)}>
        {d.places
          .filter((p) => p.active)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {money(byPlace.get(p.id)!)}
            </option>
          ))}
      </select>
    </label>
  );
}
function NewLoan({ d }: Props) {
  const [params] = useSearchParams();
  const [direction, choose] = useState<Loan["direction"]>(
    params.get("tipo") === "cobro" ? "Me deben" : "Debo",
  );
  const [name, rename] = useState("");
  const [amount, set] = useState(0);
  const [first, setDate] = useState(today());
  const [count, change] = useState("1");
  const [date, when] = useState(today());
  const [place, pick] = useState(d.places.find((p) => p.active)!.id);
  const [existing, prior] = useState(true);
  const [created, mark] = useState("");
  const save = useSave();
  if (created && loans(d).some((l) => l.id === created))
    return <Navigate replace to={root + "/" + created} />;
  return (
    <>
      <Back title="Nuevo préstamo" to={root} />
      <div className="tabs">
        {(["Debo", "Me deben"] as const).map((k) => (
          <button
            key={k}
            aria-pressed={direction === k}
            onClick={() => choose(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const loan: Loan = {
            id: crypto.randomUUID(),
            name: name.trim(),
            direction,
            amount,
            first,
            count: +count,
            date: existing ? today() : date,
            place: existing ? "" : place,
            created: Date.now(),
            payments: [],
          };
          save(async () => {
            await store(d, loan);
            mark(loan.id);
          });
        }}
      >
        <label>
          Nombre o referencia
          <input
            required
            maxLength={50}
            value={name}
            onChange={(e) => rename(e.target.value)}
            placeholder="Ej. Préstamo familiar"
          />
        </label>
        <label>
          Situación
          <select
            value={existing ? "previo" : "nuevo"}
            onChange={(e) => prior(e.target.value === "previo")}
          >
            <option value="previo">Ya incluido en mis saldos</option>
            <option value="nuevo">
              {direction === "Debo"
                ? "Registrar dinero recibido"
                : "Registrar dinero entregado"}
            </option>
          </select>
        </label>
        <Amount
          title={existing ? "Saldo pendiente" : "Monto prestado"}
          value={amount}
          set={set}
        />
        {!existing && (
          <>
            <Places d={d} value={place} set={pick} />
            <DateInput
              label="Fecha del préstamo"
              value={date}
              set={when}
              max={today()}
            />
          </>
        )}
        <div className="cutFields">
          <Count value={count} set={change} />
          <DateInput label="Primer vencimiento" value={first} set={setDate} />
        </div>
        <p>
          {existing
            ? "No cambia el saldo de tus lugares."
            : direction === "Debo"
              ? "El dinero se sumará al lugar elegido."
              : "El dinero saldrá del lugar elegido."}{" "}
          Se reparte en cuotas mensuales sin calcular intereses. Los movimientos
          de capital no cuentan como ingreso o gasto.
        </p>
        {!existing && date > first && (
          <p className="late">
            El vencimiento debe ser igual o posterior al préstamo.
          </p>
        )}
        <button
          className="primary"
          disabled={
            !name.trim() ||
            !amount ||
            +count > amount ||
            (!existing && date > first)
          }
        >
          Guardar préstamo
        </button>
      </form>
    </>
  );
}
function LoanDetail({ d, l }: Props & { l: Loan }) {
  const { left, paid, rows, next } = loanStatus(l);
  const [place, pick] = useState(d.places.find((p) => p.active)!.id);
  const [amount, set] = useState(next?.left ?? 0);
  const [date, when] = useState(today());
  const [paying, open] = useState(false);
  const save = useSave();
  const owe = l.direction === "Debo";
  const navigate = useNavigate();
  return (
    <>
      <Back
        title="Detalle del préstamo"
        to={owe ? root : root + "?tipo=cobro"}
      />
      <section className="panel billinfo">
        <small>{l.direction}</small>
        <h2>{l.name}</h2>
        <strong>{money(left)}</strong>
        <progress max={l.amount} value={paid} />
        <small>
          {owe ? "Pagado" : "Cobrado"} {money(paid)} de {money(l.amount)}
        </small>
        <small>
          {l.place
            ? "Movimiento inicial · " +
              displayDate(l.date) +
              " · " +
              d.places.find((p) => p.id === l.place)?.name
            : "Saldo anterior sin movimiento inicial"}
        </small>
      </section>
      {next &&
        (!paying ? (
          <button
            className="primary"
            onClick={() => {
              set(next.left);
              open(true);
            }}
          >
            {owe ? "Registrar abono" : "Registrar cobro"}
          </button>
        ) : (
          <>
            <Amount
              title={owe ? "Monto del abono" : "Monto del cobro"}
              value={amount}
              set={set}
            />
            <button className="text" onClick={() => set(left)}>
              Saldar todo · {money(left)}
            </button>
            <Places d={d} value={place} set={pick} />
            <DateInput
              label="Fecha del movimiento"
              value={date}
              set={when}
              max={today()}
            />
            <p>
              {owe ? "Se descontará del" : "Se sumará al"} lugar elegido. Se
              cubren primero las cuotas más antiguas.
            </p>
            {amount > left && (
              <p className="late">El monto supera lo pendiente.</p>
            )}
            {l.place && date < l.date && (
              <p className="late">La fecha es anterior al préstamo.</p>
            )}
            {owe && amount > balances(d).byPlace.get(place)! && (
              <p className="late">Este lugar quedará con saldo negativo.</p>
            )}
            <button
              className="primary"
              disabled={
                !amount ||
                amount > left ||
                !date ||
                date > today() ||
                (!!l.place && date < l.date)
              }
              onClick={() =>
                save(async () => {
                  await store(d, {
                    ...l,
                    payments: [
                      ...l.payments,
                      { date, place, amount, created: Date.now() },
                    ],
                  });
                  open(false);
                })
              }
            >
              {owe ? "Confirmar abono" : "Confirmar cobro"}
            </button>
            <button className="text wide" onClick={() => open(false)}>
              Cancelar
            </button>
          </>
        ))}
      {l.payments.length > 0 && (
        <>
          <h2>{owe ? "Abonos" : "Cobros"}</h2>
          {l.payments.map((m, i) => (
            <div key={i} className="panel entry">
              <div>
                {d.places.find((p) => p.id === m.place)?.name}
                <small>{displayDate(m.date)}</small>
              </div>
              <b>{money(m.amount)}</b>
            </div>
          ))}
          <button
            className="text wide"
            onClick={() =>
              confirm(
                "¿Deshacer el último movimiento y actualizar el saldo?",
              ) &&
              save(() => store(d, { ...l, payments: l.payments.slice(0, -1) }))
            }
          >
            Deshacer último movimiento
          </button>
        </>
      )}
      <h2>Cuotas</h2>
      {rows.map((r) => (
        <section key={r.i} className="panel loanRow">
          <div className="billhead">
            <b>Cuota {r.i + 1}</b>
            <b className={!r.left ? "green" : r.date < today() ? "late" : ""}>
              {r.left ? money(r.left) : "Saldada"}
            </b>
          </div>
          <small>
            {displayDate(r.date)} · Original {money(r.value)}
          </small>
          {!!r.left && owe && (
            <CalendarButton
              id={l.id + "-" + r.i}
              date={r.date}
              name={l.name + " · Cuota " + (r.i + 1)}
            />
          )}
        </section>
      ))}
      {!l.payments.length && (
        <button
          className="danger"
          onClick={() =>
            confirm(
              "¿Eliminar el préstamo y revertir el movimiento inicial si lo hubo?",
            ) &&
            save(async () => {
              await store(d, l, true);
              navigate(root, { replace: true });
            })
          }
        >
          Eliminar préstamo
        </button>
      )}
    </>
  );
}
