import { usePageState } from "./Daily";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { money, today, displayDate, type Data } from "./model";
import { dueDate } from "./bills";
import { monthEnd } from "./planning";
import { saveClosing, removeClosing } from "./db";
import { useSave } from "./Accounts";
import {
  agenda,
  snapshot,
  sameTotals,
  variation,
  type Closing,
  type DayEvent,
} from "./statistics";
import "./insights.css";

type Props = { d: Data; date: string };
const label = (month: string) =>
  new Date(month + "-01T12:00:00")
    .toLocaleDateString("es-CL", { month: "short", year: "numeric" })
    .replace(" de ", " ");
const net = (c: Closing) => c.income - c.expenses;
function Difference({
  title,
  value,
  prior,
}: {
  title: string;
  value: number;
  prior: number;
}) {
  const { delta, percent } = variation(value, prior);
  return (
    <div className="metric">
      <div>
        <b>{title}</b>
        <small>
          {money(prior)} → {money(value)}
        </small>
      </div>
      <div>
        <b>
          {delta > 0 ? "+" : ""}
          {money(delta)}
        </b>
        <small>
          {!delta
            ? "Sin cambios"
            : percent === null
              ? "Base en cero"
              : (percent > 0 ? "+" : "") +
                percent.toLocaleString("es-CL") +
                " %"}
        </small>
      </div>
    </div>
  );
}
function CompareRows({ a, b }: { a: Closing; b: Closing }) {
  const ids = [...new Set([...b.groups, ...a.groups].map((g) => g.category))];
  return (
    <>
      <section className="panel stats">
        <Difference title="Ingresos" prior={a.income} value={b.income} />
        <Difference title="Gastos" prior={a.expenses} value={b.expenses} />
        <Difference title="Balance" prior={net(a)} value={net(b)} />
      </section>
      {!!ids.length && (
        <>
          <h2>Gastos por categoría</h2>
          <section className="panel stats">
            {ids.map((id) => {
              const before = a.groups.find((g) => g.category === id),
                now = b.groups.find((g) => g.category === id);
              return (
                <Difference
                  key={id}
                  title={now?.name ?? before!.name}
                  prior={before?.amount ?? 0}
                  value={now?.amount ?? 0}
                />
              );
            })}
          </section>
        </>
      )}
    </>
  );
}
export default function Insights({
  d,
  date,
  tab,
  select,
}: Props & { tab: string; select: (s: string) => void }) {
  if (tab === "Comparar") return <Comparison key={date} d={d} date={date} />;
  if (tab === "Calendario")
    return <MonthCalendar key={date} d={d} date={date} />;
  return <CloseMonth d={d} date={date} select={select} />;
}
function Comparison({ d, date }: Props) {
  const [interval, change] = useState(1);
  const [chosen, pick] = useState("");
  const day = today();
  const series = Array.from({ length: 6 }, (_, i) =>
    snapshot(d, dueDate(date, i - 5).slice(0, 7), day),
  );
  const max = Math.max(1, ...series.flatMap((s) => [s.income, s.expenses]));
  const prior = snapshot(d, dueDate(date, -interval).slice(0, 7), day);
  const current = series[5],
    focus = series.find((s) => s.month === chosen) ?? current;
  return (
    <>
      <section className="panel stats plot">
        <div className="legend">
          <span>
            <i className="inDot" />
            Ingresos
          </span>
          <span>
            <i className="outDot" />
            Gastos
          </span>
        </div>
        <div className="columns">
          {series.map((s) => (
            <button
              key={s.month}
              aria-label={label(s.month)}
              aria-pressed={focus === s}
              onClick={() => pick(s.month)}
            >
              <span>
                <i style={{ height: (s.income / max) * 100 + "%" }} />
                <i style={{ height: (s.expenses / max) * 100 + "%" }} />
              </span>
              {label(s.month).slice(0, 3)}
            </button>
          ))}
        </div>
        <div className="metric" aria-live="polite">
          <b>{label(focus.month)}</b>
          <b className="green">{money(focus.income)}</b>
          <b className="blue">{money(focus.expenses)}</b>
        </div>
      </section>
      <label>
        Comparar con
        <select value={interval} onChange={(e) => change(+e.target.value)}>
          <option value={1}>Mes anterior</option>
          <option value={12}>Mismo mes del año anterior</option>
        </select>
      </label>
      <h2>
        {label(prior.month)} → {label(current.month)}
      </h2>
      {current.month === day.slice(0, 7) && (
        <p className="statsHint">
          El mes actual sigue en curso. Se compara lo registrado con todo el mes
          de referencia.
        </p>
      )}
      <CompareRows a={prior} b={current} />
    </>
  );
}
const colors: Record<DayEvent["type"], string> = {
  Entrada: "#86efac",
  Gasto: "#7dd3fc",
  Movimiento: "#a1a1aa",
  Pendiente: "#fcd68a",
  Previsto: "#c4b5fd",
};
function MonthCalendar({ d, date }: Props) {
  const month = date.slice(0, 7),
    day = today();
  const events = agenda(d, month, day);
  const [selected, pick] = usePageState(
    "day" + month,
    day.startsWith(month) ? day : (events[0]?.date ?? date),
  );
  const offset = (new Date(date + "T12:00:00").getDay() + 6) % 7;
  const count = Number(monthEnd(date).slice(8));
  const active = events.filter((e) => e.date === selected);
  return (
    <>
      <section className="panel monthGrid">
        <div className="week">
          {"LMXJVSD".split("").map((t) => (
            <span key={t}>{t}</span>
          ))}
          {Array.from({ length: count }, (_, i) => {
            const key = month + "-" + String(i + 1).padStart(2, "0");
            const types = [
              ...new Set(
                events.filter((e) => e.date === key).map((e) => e.type),
              ),
            ];
            return (
              <button
                aria-label={
                  displayDate(key) +
                  (types.length ? " · " + types.join(", ") : "")
                }
                aria-current={key === day ? "date" : undefined}
                aria-pressed={selected === key}
                style={{ gridColumnStart: i ? undefined : offset + 1 }}
                key={key}
                onClick={() => pick(key)}
              >
                {i + 1}
                <span>
                  {types.map((t) => (
                    <i key={t} style={{ background: colors[t] }} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <div className="legend">
          {Object.entries(colors).map(([t, c]) => (
            <span key={t}>
              <i style={{ background: c }} />
              {t}
            </span>
          ))}
        </div>
      </section>
      <div aria-live="polite">
        <h2>{displayDate(selected)}</h2>
        {active.length ? (
          <section className="panel stats">
            {active.map((e, i) =>
              e.to ? (
                <Link to={e.to} className="metric" key={i}>
                  <div>
                    <b>{e.name}</b>
                    <small>{e.detail}</small>
                  </div>
                  <b style={{ color: colors[e.type] }}>
                    {money(e.amount)}
                    <ChevronRight size={15} />
                  </b>
                </Link>
              ) : (
                <div className="metric" key={i}>
                  <div>
                    <b>{e.name}</b>
                    <small>{e.detail}</small>
                  </div>
                  <b style={{ color: colors[e.type] }}>{money(e.amount)}</b>
                </div>
              ),
            )}
          </section>
        ) : (
          <p>Sin movimientos ni vencimientos.</p>
        )}
      </div>
      <p className="statsHint">
        Los pagos pendientes y los cobros previstos se muestran en su fecha.
        Solo los movimientos registrados afectan tus saldos.
      </p>
    </>
  );
}
function CloseMonth({
  d,
  date,
  select,
}: Props & { select: (date: string) => void }) {
  const month = date.slice(0, 7),
    day = today(),
    save = useSave();
  const live = snapshot(d, month, day);
  const list = [...(d.closings ?? [])].reverse();
  const stored = list.find((c) => c.month === month);
  const show = stored ?? live;
  const differs = stored && !sameTotals(stored, live);
  const current = month === day.slice(0, 7);
  return (
    <>
      <section className="panel stats closing">
        <small>
          {stored
            ? "Cierre guardado el " + displayDate(stored.date)
            : "Balance registrado"}
        </small>
        <strong>{money(net(show))}</strong>
        <div className="metric">
          <span>Ingresos</span>
          <b className="green">{money(show.income)}</b>
        </div>
        <div className="metric">
          <span>Gastos</span>
          <b>{money(show.expenses)}</b>
        </div>
        {show.groups.map((g) => (
          <div key={g.category} className="metric">
            <small>{g.name}</small>
            <span>{money(g.amount)}</span>
          </div>
        ))}
      </section>
      {differs && (
        <>
          <h2>Guardado → actual</h2>
          <p className="statsHint">
            Hay cambios desde el cierre. El resumen y los gráficos usan los
            datos actuales.
          </p>
          <CompareRows a={stored} b={live} />
        </>
      )}
      {month > day.slice(0, 7) ? (
        <p>Elige el mes actual o uno anterior para guardar un cierre.</p>
      ) : (
        <>
          <p className="statsHint">
            {current ? "El mes sigue en curso. " : ""}El cierre conserva las
            cifras registradas hasta el momento. Puedes seguir editando
            movimientos.
          </p>
          {(!stored || differs) && (
            <button
              className="primary"
              onClick={() => {
                if (
                  !stored ||
                  confirm(
                    "¿Reemplazar el cierre guardado por las cifras actuales?",
                  )
                )
                  save(() => saveClosing(d, live));
              }}
            >
              {stored ? "Actualizar cierre" : "Guardar cierre"}
            </button>
          )}
          {stored && (
            <button
              className="text wide"
              onClick={() =>
                confirm(
                  "¿Eliminar solo el cierre? Todos los movimientos se conservarán.",
                ) && save(() => removeClosing(d, month))
              }
            >
              Eliminar cierre
            </button>
          )}
        </>
      )}
      {!!list.length && (
        <>
          <h2>Cierres guardados</h2>
          {list.map((c) => (
            <button
              className="panel savedMonth"
              key={c.month}
              onClick={() => {
                select(c.month + "-01");
                window.scrollTo(0, 0);
              }}
            >
              {label(c.month)}
              <b>{money(net(c))}</b>
            </button>
          ))}
        </>
      )}
    </>
  );
}
