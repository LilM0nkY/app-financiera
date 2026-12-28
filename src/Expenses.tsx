import { RegisterSimulation } from "./RegisterSimulation";
import { cycle } from "./credit";
import { allocate, validParts, type Part } from "./payments";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Calculator, Plus, CalendarDays, ChevronRight } from "lucide-react";
import { Amount, Back, useSave } from "./Accounts";
import { useDefaultPlace } from "./Daily";
import { savePlan } from "./db";
import { displayDate, money, today, type Data } from "./model";
import { emptyPlan, planningActive, type PlannedExpense } from "./planning";
import { paymentMethods, simulateExpense } from "./simulation";

export function Expenses({ d }: { d: Data }) {
  const plan = d.plan ?? emptyPlan(),
    day = today();
  const active = planningActive(d, day);
  const items = [...(plan.expenses ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const [draft, set] = useState<PlannedExpense>();
  const save = useSave();
  function open(item: PlannedExpense) {
    set(item);
    window.scrollTo(0, 0);
  }
  if (draft)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(async () => {
            const expenses = items.filter((x) => x.id !== draft.id);
            expenses.push({ ...draft, name: draft.name.trim() });
            await savePlan(d, {
              ...plan,
              enabled: plan.enabled === true ? true : undefined,
              expenses,
            });
            set(undefined);
          });
        }}
      >
        <h2>
          {items.some((e) => e.id === draft.id)
            ? "Editar gasto previsto"
            : "Nuevo gasto previsto"}
        </h2>
        <label>
          Nombre del gasto
          <input
            required
            maxLength={50}
            placeholder="Ej. Supermercado"
            value={draft.name}
            onChange={(e) => set({ ...draft, name: e.target.value })}
          />
        </label>
        <Amount
          title="Monto previsto"
          value={draft.amount}
          set={(amount) => set({ ...draft, amount })}
        />
        <label>
          Fecha prevista
          <span className="date">
            {displayDate(draft.date) || "Elige una fecha"}
            <input
              required
              type="date"
              min={day}
              max="9998-12-31"
              value={draft.date}
              onChange={(e) => set({ ...draft, date: e.target.value })}
            />
          </span>
        </label>
        <p>
          Se incluirá en tu planificación sin descontar dinero. Evita agregar
          cuentas o cuotas que ya tienes registradas.
        </p>
        <button
          disabled={!draft.amount || !draft.name.trim() || !draft.date}
          className="primary"
        >
          {active ? "Guardar previsión" : "Guardar y activar"}
        </button>
        <button
          type="button"
          className="text wide"
          onClick={() => set(undefined)}
        >
          Cancelar
        </button>
      </form>
    );
  return (
    <>
      <section
        className={active ? "planSwitch activePlan" : "panel planSwitch"}
      >
        <div className="billhead">
          <strong>{active ? "Planificación activa" : "Gasto diario"}</strong>
          <button
            className="text"
            aria-pressed={active}
            onClick={() =>
              save(() => savePlan(d, { ...plan, enabled: !active }))
            }
          >
            {active ? "Desactivar" : "Activar"}
          </button>
        </div>
        {!active && (
          <small>
            Actívalo aquí o guarda un gasto previsto. Tus cuentas e ingresos
            siguen funcionando.
          </small>
        )}
      </section>
      <button
        className="primary"
        onClick={() =>
          open({ id: crypto.randomUUID(), name: "", amount: 0, date: day })
        }
      >
        <Plus size={18} />
        Prever un gasto
      </button>
      <Link className="panel featureLink simulateLink" to="/plan/simular">
        <Calculator size={19} />
        Simular un gasto
        <ChevronRight size={17} />
      </Link>
      {items.length > 0 && <h2>Gastos previstos</h2>}
      {items.map((e) => (
        <section key={e.id} className="panel plannedItem">
          <div className="billhead">
            <strong>{e.name}</strong>
            <b>{money(e.amount)}</b>
          </div>
          <small>
            <CalendarDays size={14} /> {displayDate(e.date)}
            {e.date < day ? " · Fecha pasada" : !active ? " · En pausa" : ""}
          </small>
          <div className="expenseActions">
            <Link to={"/agregar/previsto/" + e.id}>Registrar</Link>
            <Link to={"/plan/simular?gasto=" + e.id}>Simular</Link>
            <button onClick={() => open(e)}>Editar</button>
            <button
              onClick={() => {
                if (
                  confirm(
                    "¿Quitar esta previsión sin modificar tus movimientos?",
                  )
                )
                  save(() =>
                    savePlan(d, {
                      ...plan,
                      expenses: items.filter((x) => x.id !== e.id),
                    }),
                  );
              }}
            >
              Quitar
            </button>
          </div>
        </section>
      ))}
      {items.length > 0 && (
        <p>
          Usa Registrar cuando pagues. Si ya lo anotaste por otra vía, quita la
          previsión. Al pasar la fecha deja de contar.
        </p>
      )}
    </>
  );
}

export function ExpenseSimulator({ d }: { d: Data }) {
  const [query] = useSearchParams();
  const plannedId = query.get("gasto");
  const item = d.plan?.expenses?.find((x) => x.id === plannedId);
  const methods = paymentMethods(d);
  const last = useDefaultPlace(d.places);
  const [amount, setAmount] = useState(item?.amount ?? 0);
  const [selected, choose] = useState<Part[]>([
    { key: "place:" + last, amount: 0 },
  ]);
  const parts = allocate(selected, amount);
  const valid =
    validParts(parts, amount) &&
    parts.every((p) => methods.some((m) => m.key === p.key));
  const result = valid
    ? simulateExpense(d, today(), amount, parts, item?.id)
    : null;

  return (
    <>
      <Back title="Simular un gasto" to="/plan" />
      <p>
        {item ? item.name + " · " : ""}Simulación para hoy. Las cuotas se
        calculan sin intereses.
      </p>
      <Amount title="Total de la compra" value={amount} set={setAmount} />
      <h2>¿Cómo pagarías?</h2>
      <PaymentFields
        methods={methods}
        amount={amount}
        date={today()}
        selected={selected}
        choose={choose}
      />
      {result && (
        <section className="panel simulationResult" aria-live="polite">
          <small>Disponible después de la compra</small>
          <strong className={result.available < 0 ? "late" : "blue"}>
            {money(result.available)}
          </strong>
          <div className="billhead">
            <span>Saldo total</span>
            <b>{money(result.total)}</b>
          </div>
          {result.credit > 0 && (
            <div className="billhead">
              <span>Deuda adicional</span>
              <b>{money(result.credit)}</b>
            </div>
          )}
          {result.rows.map((r) => (
            <div key={r.key} className="methodResult">
              <div className="billhead">
                <span>
                  {r.name} · {r.due ? "Cupo" : "Saldo"}
                </span>
                <b className={r.left < 0 ? "late" : ""}>{money(r.left)}</b>
              </div>
              {r.due && (
                <small>
                  {r.count > 1 ? "Primer pago de " : "Pago de "}
                  {money(r.first)} el {displayDate(r.due)}
                </small>
              )}
              {r.left < 0 && (
                <small className="late">
                  {r.due ? "Cupo insuficiente" : "Saldo insuficiente"} · Faltan{" "}
                  {money(-r.left)}
                </small>
              )}
            </div>
          ))}
          {planningActive(d, today()) && (
            <div className="methodResult">
              <small>
                Tras los demás compromisos y gastos previstos hasta el{" "}
                {displayDate(result.end)}
              </small>
              <b>{money(result.pool)}</b>
            </div>
          )}
          {result.credit > 0 && (
            <small>
              El crédito reduce tu cupo. Solo las cuotas que vencen este mes
              bajan el disponible.
            </small>
          )}
        </section>
      )}
      {result &&
        (plannedId && !item ? (
          <p>Este gasto previsto ya no está disponible.</p>
        ) : (
          <RegisterSimulation
            d={d}
            amount={amount}
            parts={parts}
            date={today()}
            planned={item}
          />
        ))}
    </>
  );
}

export function PaymentFields({
  methods,
  amount,
  date,
  selected,
  choose,
}: {
  methods: ReturnType<typeof paymentMethods>;
  amount: number;
  date: string;
  selected: Part[];
  choose: (parts: Part[]) => void;
}) {
  const parts = allocate(selected, amount);
  const rest = parts[parts.length - 1].amount;
  function change(index: number, part: Part) {
    choose(selected.map((p, i) => (i === index ? part : p)));
  }
  return (
    <>
      {parts.map((p, i) => {
        const method = methods.find((m) => m.key === p.key);
        const count = p.count ?? 1;
        return (
          <section key={i} className="panel payPart">
            <div className="billhead">
              <select
                aria-label={"Método " + (i + 1)}
                value={p.key}
                onChange={(e) =>
                  change(i, { key: e.target.value, amount: p.amount })
                }
              >
                {methods
                  .filter(
                    (m) =>
                      m.key === p.key || !parts.some((x) => x.key === m.key),
                  )
                  .map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.name}
                      {m.card && !m.name.toLowerCase().includes("crédito")
                        ? " · Crédito"
                        : ""}
                    </option>
                  ))}
              </select>
              {parts.length > 1 && (
                <button
                  type="button"
                  className="text"
                  aria-label={"Quitar método " + (i + 1)}
                  onClick={() => choose(selected.filter((_, n) => i !== n))}
                >
                  Quitar
                </button>
              )}
            </div>
            {method && (
              <small>
                {method.card ? "Cupo actual" : "Saldo actual"} ·{" "}
                {money(method.balance)}
              </small>
            )}
            {i < parts.length - 1 ? (
              <Amount
                title={"Monto con " + method?.name}
                value={p.amount}
                set={(amount) => change(i, { ...p, amount })}
              />
            ) : parts.length > 1 ? (
              <div className="billhead">
                <small>Resto automático</small>
                <b>{money(Math.max(0, rest))}</b>
              </div>
            ) : null}
            {method?.card && (
              <>
                <label>
                  Cuotas sin intereses
                  <input
                    inputMode="numeric"
                    aria-label={"Cuotas · " + method?.name}
                    value={p.count === 0 ? "" : count}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) =>
                      change(i, {
                        ...p,
                        count: +e.target.value.replace(/\D/g, "").slice(0, 4),
                      })
                    }
                  />
                </label>
                {count > 0 && count <= Math.min(p.amount, 1200) && date ? (
                  <small>
                    Primer pago · {money(Math.ceil(p.amount / count))} el{" "}
                    {displayDate(cycle(date, method.card).due)}
                    {count > 1 &&
                      " · Última cuota el " +
                        displayDate(cycle(date, method.card, count - 1).due)}
                  </small>
                ) : (
                  p.amount > 0 && (
                    <small className="late">
                      Revisa la cantidad de cuotas.
                    </small>
                  )
                )}
              </>
            )}
          </section>
        );
      })}
      {parts.length < methods.length && (
        <button
          type="button"
          className="text wide"
          onClick={() => {
            const next = methods.find(
              (m) => !parts.some((p) => p.key === m.key),
            )!;
            choose([
              ...selected.map((p, i) =>
                i === selected.length - 1 ? { ...p, amount: 0 } : p,
              ),
              { key: next.key, amount: 0 },
            ]);
          }}
        >
          <Plus size={17} />
          Combinar otro método
        </button>
      )}
      {amount > 0 && parts.some((p) => p.amount <= 0) && (
        <p className="late">
          {rest <= 0
            ? "Deja una parte del total para el último método."
            : "Indica cuánto pagarías con cada método."}
        </p>
      )}
    </>
  );
}
