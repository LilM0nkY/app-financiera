import { useState } from "react";
import { Link, Navigate, useParams, useNavigate } from "react-router-dom";
import {
  CreditCard,
  ChevronRight,
  Plus,
  Settings,
  ReceiptText,
  Check,
  ArrowUpRight,
} from "lucide-react";
import { Amount, Back, useSave } from "./Accounts";
import {
  balances,
  categories,
  displayDate,
  money,
  today,
  type Data,
} from "./model";
import {
  amend,
  creditTotals,
  cycle,
  replacePurchase,
  settle,
  statements,
  undoPayment,
  payments,
  type Card,
  type Purchase,
  type Statement,
} from "./credit";
import { saveCard } from "./db";
import { monthNumber } from "./bills";
import "./card.css";
import { CalendarButton } from "./CalendarButton";
import { CategoryOptions, ExtraFields } from "./Personalize";
import { cardPath, cards, cardName, statementKey } from "./debts";
import { Simulator } from "./Loans";
type Props = { d: Data };
type WithCard = Props & { c: Card };
const root = "/tarjeta";
const invoice = (key: string) => root + "/factura/" + key;
const purchase = (id: string) => root + "/compra/" + id;
function state(s: Statement) {
  return s.payment
    ? "Pagada"
    : s.amount === 0
      ? "Sin saldo"
      : s.due < today()
        ? "Atrasada"
        : s.close > today()
          ? "Proyectada"
          : "Facturada";
}
export function CardHome({ d, show }: Props & { show: (n: number) => string }) {
  const total = cards(d).reduce((sum, c) => sum + creditTotals(c).debt, 0);
  return (
    <Link to={root} className="entry panel creditHome">
      <span className="icon">
        <CreditCard size={21} />
      </span>
      <div>
        {cards(d).length > 1 ? "Tarjetas de crédito" : "Tarjeta de crédito"}
        <small>{d.card ? "Deuda total" : "Configurar cupo y fechas"}</small>
      </div>
      {d.card && <b>{show(total)}</b>}
      <ChevronRight size={16} />
    </Link>
  );
}
export function CardPage({ d }: Props) {
  const { mode, key } = useParams();
  const list = cards(d);
  const id =
    mode === "factura"
      ? key?.includes(":")
        ? key.split(":")[0]
        : undefined
      : key;
  const c =
    (mode === "compra" || mode === "duplicar") && key
      ? list.find((x) => x.purchases.some((p) => p.id === key))
      : list.find((x) => x.id === id);
  if (!d.card || mode === "nueva") return <Setup key="new" d={d} />;
  if (!c) return <Navigate replace to={root} />;
  if (mode === "ajustes") return <Setup key={c.id ?? "main"} d={d} old={c} />;
  if (mode === "simular") return <Simulator d={d} initial={c} />;
  if (mode === "compra" || mode === "duplicar" || mode === "registrar") {
    const item =
      mode === "registrar" ? undefined : c.purchases.find((p) => p.id === key);
    if (item?.expenseId)
      return (
        <Navigate
          replace
          to={
            (mode === "duplicar" ? "/duplicar/" : "/editar/") + item.expenseId
          }
        />
      );
    return (
      <Buy
        key={mode + key}
        d={d}
        c={c}
        old={mode === "compra" ? item : undefined}
        seed={item}
      />
    );
  }
  if (mode === "factura") {
    const s = statements(c).find((s) => statementKey(c, s.close) === key);
    if (!s) return <Navigate replace to={root} />;
    return <Invoice key={key} d={d} c={c} s={s} />;
  }
  return <Overview key={c.id ?? "main"} c={c} d={d} />;
}
function Setup({ d, old }: Props & { old?: Card }) {
  const save = useSave();
  const [name, rename] = useState(old?.name ?? "");
  const [id] = useState(() =>
    old ? old.id : d.card ? crypto.randomUUID() : undefined,
  );
  const [created, setCreated] = useState(false);
  const [limit, set] = useState(old?.limit ?? 0);
  const [cut, setCut] = useState(String(old?.cut ?? ""));
  const [payDay, setPay] = useState(String(old?.payDay ?? ""));
  const locked = !!old && Object.keys(old.changes).length > 0;
  const valid = (x: string) => Number.isInteger(+x) && +x >= 1 && +x <= 31;
  const c: Card = {
    ...(id ? { id } : {}),
    ...(name.trim() ? { name: name.trim() } : {}),
    limit,
    cut: +cut,
    payDay: +payDay,
    purchases: old?.purchases ?? [],
    changes: old?.changes ?? {},
  };
  if (created && cards(d).some((x) => x.id === id))
    return <Navigate replace to={cardPath(c)} />;
  return (
    <>
      <Back
        title={old ? "Ajustes de tarjeta" : "Tarjeta de crédito"}
        to={old ? cardPath(old) : d.card ? root : "/"}
      />
      <section className="plastic">
        <div>
          <CreditCard />
          <span>Crédito</span>
        </div>
        <small>Cupo total</small>
        <strong>{money(limit)}</strong>
        <div>
          <span>Facturación · {cut || "—"}</span>
          <span>Pago · {payDay || "—"}</span>
        </div>
      </section>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (
            old?.purchases.length &&
            (old.cut !== +cut || old.payDay !== +payDay) &&
            !confirm(
              "Se recalcularán las fechas de todas tus compras pendientes. ¿Continuar?",
            )
          )
            return;
          if (/\d{12}/.test(name.replace(/\D/g, "")))
            return alert("Usa un alias sin número de tarjeta.");
          save(async () => {
            await saveCard(d, c);
            setCreated(true);
          });
        }}
      >
        <label>
          Alias de tarjeta
          <input
            placeholder="Ej. Principal"
            maxLength={30}
            required={!!id}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <Amount title="Cupo total" value={limit} set={set} />
        <div className="cutFields">
          <label>
            Día de facturación
            <input
              type="number"
              min="1"
              max="31"
              inputMode="numeric"
              placeholder="1 a 31"
              required
              disabled={locked}
              value={cut}
              onChange={(e) => setCut(e.target.value)}
            />
          </label>
          <label>
            Día de pago
            <input
              type="number"
              min="1"
              max="31"
              inputMode="numeric"
              placeholder="1 a 31"
              required
              disabled={locked}
              value={payDay}
              onChange={(e) => setPay(e.target.value)}
            />
          </label>
        </div>
        {locked && (
          <p>
            Las fechas están bloqueadas para conservar tus pagos, apartados y
            correcciones.
          </p>
        )}
        <p>
          Las compras del día de cierre entran en esa factura. El pago vence en
          la primera fecha de pago posterior al cierre. En meses cortos se usa
          el último día.
        </p>
        <button
          className="primary"
          disabled={!limit || !valid(cut) || !valid(payDay)}
        >
          Guardar tarjeta
        </button>
        <p>
          Solo necesitas el cupo y los días del mes. La app no se conecta al
          banco.
        </p>
      </form>
    </>
  );
}
function Overview({ c, d }: WithCard) {
  const navigate = useNavigate();
  const suffix = c.id ? "/" + c.id : "";
  const { rows, pending, debt, free } = creditTotals(c);
  const [tab, select] = useState("Facturas");
  const next = pending[0];
  return (
    <>
      <Back title="Tarjeta de crédito" to="/" />
      <div className="switchCards">
        <select
          aria-label="Tarjeta activa"
          value={cardPath(c)}
          onChange={(e) => navigate(e.target.value)}
        >
          {cards(d).map((x) => (
            <option key={cardPath(x)} value={cardPath(x)}>
              {cardName(x)}
            </option>
          ))}
        </select>
        <Link className="text" to="/tarjeta/nueva">
          <Plus size={16} />
          Otra tarjeta
        </Link>
      </div>
      <section className="plastic">
        <div>
          <span>Deuda total</span>
          <Link
            to={"/tarjeta/ajustes" + suffix}
            aria-label="Ajustes de tarjeta"
          >
            <Settings size={20} />
          </Link>
        </div>
        <strong>{money(debt)}</strong>
        <progress max={c.limit} value={Math.min(debt, c.limit)} />
        <div>
          <span>Cupo disponible</span>
          <b>{money(free)}</b>
        </div>
        <small>
          Cupo total {money(c.limit)} · Corte {c.cut} · Pago {c.payDay}
          <br />
          Uso del cupo · {Math.round((debt / c.limit) * 1000) / 10}%
        </small>
      </section>
      {free < 0 && (
        <p className="late">La deuda supera el cupo en {money(-free)}.</p>
      )}
      <Link className="primary" to={"/tarjeta/registrar" + suffix}>
        <Plus size={19} />
        Registrar compra
      </Link>
      <div className="actions">
        <Link to={"/tarjeta/simular" + suffix}>Simular cuotas</Link>
        <Link to="/prestamos">Préstamos</Link>
      </div>
      {next && (
        <Link
          className="entry panel creditHome"
          to={invoice(statementKey(c, next.close))}
        >
          <span className="icon">
            <ArrowUpRight />
          </span>
          <div>
            {next.due < today() ? "Pago atrasado" : "Próximo pago"}
            <small>{displayDate(next.due)}</small>
          </div>
          <b>{money(next.amount)}</b>
          <ChevronRight size={16} />
        </Link>
      )}
      <div className="tabs billtabs">
        {["Facturas", "Compras", "Pagadas"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === "Compras"
        ? [...c.purchases]
            .sort(
              (a, b) => b.date.localeCompare(a.date) || b.created - a.created,
            )
            .map((p) => (
              <Link className="entry panel" to={purchase(p.id)} key={p.id}>
                <span className="icon">
                  <CreditCard size={20} />
                </span>
                <div>
                  {p.name}
                  <small>
                    {displayDate(p.date)} · {p.count}{" "}
                    {p.count === 1 ? "cuota" : "cuotas"}
                  </small>
                </div>
                <b>{money(p.amount)}</b>
              </Link>
            ))
        : rows
            .filter((s) => (tab === "Pagadas" ? s.payment : !s.payment))
            .map((s) => (
              <Link
                className="entry panel"
                key={s.close}
                to={invoice(statementKey(c, s.close))}
              >
                <span
                  className={
                    "icon " +
                    (s.payment
                      ? "green"
                      : s.due < today() && s.amount
                        ? "late"
                        : "")
                  }
                >
                  {s.payment ? <Check size={19} /> : <ReceiptText size={19} />}
                </span>
                <div>
                  Cierre {displayDate(s.close)}
                  <small>
                    {state(s)} · {displayDate(s.payment?.date ?? s.due)}
                  </small>
                </div>
                <b>{money(s.payment ? s.billed : s.amount)}</b>
              </Link>
            ))}
      {(!rows.length ||
        (tab === "Pagadas" && !rows.some((s) => s.payment)) ||
        (tab === "Facturas" && rows.every((s) => s.payment))) && (
        <p className="emptybill">
          {tab === "Pagadas"
            ? "Aún no hay facturas pagadas."
            : !rows.length
              ? "Registra una compra para ver tus facturas."
              : "No tienes facturas pendientes."}
        </p>
      )}
    </>
  );
}
function DateField({
  title,
  date,
  set,
}: {
  title: string;
  date: string;
  set: (v: string) => void;
}) {
  return (
    <label>
      {title}
      <span className="date">
        {displayDate(date) || "Elegir fecha"}
        <input
          aria-label={title}
          type="date"
          required
          max={today()}
          value={date}
          onChange={(e) => set(e.target.value)}
        />
      </span>
    </label>
  );
}
function Buy({
  d,
  c: initial,
  old,
  seed,
}: WithCard & { old?: Purchase; seed?: Purchase }) {
  const navigate = useNavigate();
  const [selected, select] = useState(initial.id ?? "");
  const c = cards(d).find((x) => (x.id ?? "") === selected) ?? initial;
  const [charge, kind] = useState<Purchase["charge"]>(seed?.charge);
  const [description, setDescription] = useState(seed?.description ?? "");
  const [favorite, toggle] = useState(!!old?.favorite);
  const [name, rename] = useState(seed?.name ?? "");
  const [amount, set] = useState(seed?.amount ?? 0);
  const [count, change] = useState(String(seed?.count ?? 1));
  const [date, setDate] = useState(old?.date ?? today());
  const [category, choose] = useState(seed?.category ?? categories[0]);
  const save = useSave();
  const valid =
    Number.isInteger(+count) &&
    +count >= 1 &&
    +count <= 1200 &&
    +count <= amount &&
    date &&
    date <= today();
  const first = valid ? cycle(date, c) : null;
  return (
    <>
      <Back
        title={
          old
            ? "Editar compra"
            : seed
              ? "Duplicar compra"
              : "Compra con tarjeta"
        }
        to={cardPath(c)}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(async () => {
            const p: Purchase = {
              id: old?.id ?? crypto.randomUUID(),
              created: old?.created ?? Date.now(),
              amount,
              count: +count,
              name: name.trim(),
              date,
              category,
              ...(charge ? { charge } : {}),
              ...(description.trim()
                ? { description: description.trim() }
                : {}),
              ...(favorite ? { favorite: true } : {}),
            };
            const updated =
              old &&
              old.amount === amount &&
              old.count === p.count &&
              old.date === date
                ? {
                    ...c,
                    purchases: c.purchases.map((item) =>
                      item.id === p.id ? p : item,
                    ),
                  }
                : replacePurchase(c, p.id, p);
            if (
              creditTotals(updated).free < 0 &&
              !confirm("La deuda superará tu cupo. ¿Registrar de todas formas?")
            )
              return;
            await saveCard(d, updated);
            navigate(cardPath(c), { replace: true });
          });
        }}
      >
        {!old && cards(d).length > 1 ? (
          <label>
            Tarjeta
            <select value={selected} onChange={(e) => select(e.target.value)}>
              {cards(d).map((x) => (
                <option key={cardPath(x)} value={x.id ?? ""}>
                  {cardName(x)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>{cardName(c)}</p>
        )}
        <label>
          Tipo de cargo
          <select
            disabled={!!old}
            value={charge ?? ""}
            onChange={(e) => {
              kind((e.target.value || undefined) as Purchase["charge"]);
              if (e.target.value) choose("Cuentas");
            }}
          >
            <option value="">Compra</option>
            <option>Saldo inicial</option>
            <option>Interés</option>
            <option>Comisión</option>
          </select>
        </label>
        {charge === "Saldo inicial" && (
          <p>
            Ingresa solo la deuda anterior que aún no registraste. Usa una fecha
            que corresponda al primer cierre. No cuenta como gasto nuevo.
          </p>
        )}
        <label>
          {charge ? "Nombre del cargo" : "Nombre de la compra"}
          <input
            required
            maxLength={50}
            placeholder="Ej. Audífonos"
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <Amount
          title={charge ? "Monto del cargo" : "Monto total de la compra"}
          value={amount}
          set={set}
        />
        <div className="cutFields">
          <label>
            Categoría
            <select value={category} onChange={(e) => choose(e.target.value)}>
              <CategoryOptions d={d} selected={category} />
            </select>
          </label>
          <label>
            Cuotas
            <input
              type="number"
              required
              min="1"
              max={Math.min(1200, amount || 1200)}
              inputMode="numeric"
              value={count}
              onChange={(e) => change(e.target.value)}
            />
          </label>
        </div>
        <DateField title="Fecha de compra" date={date} set={setDate} />
        <ExtraFields
          description={description}
          setDescription={setDescription}
          favorite={favorite}
          toggle={toggle}
          copy={old ? "/tarjeta/duplicar/" + old.id : undefined}
        />
        {first && (
          <section className="panel reserve">
            <b>Primer pago · {money(Math.ceil(amount / +count))}</b>
            <small>
              Cierre {displayDate(first.close)} · Vence {displayDate(first.due)}
            </small>
            {+count > 1 && (
              <small>
                Última cuota el {displayDate(cycle(date, c, +count - 1).due)}
              </small>
            )}
          </section>
        )}
        <p>
          La compra usa cupo sin descontar dinero de tus lugares. Ingresa el
          total de todas las cuotas, incluidos los intereses si corresponde.
        </p>
        <button disabled={!valid || !name.trim()} className="primary">
          {charge ? "Guardar cargo" : "Guardar compra"}
        </button>
      </form>
      {old && (
        <button
          className="danger"
          onClick={() =>
            confirm("¿Eliminar esta compra y todas sus cuotas?") &&
            save(() => saveCard(d, replacePurchase(c, old.id)), cardPath(c))
          }
        >
          Eliminar compra
        </button>
      )}
    </>
  );
}
function Invoice({ d, c, s }: WithCard & { s: Statement }) {
  const [amount, payAmount] = useState(s.amount);
  const history = payments(c.changes[s.close] ?? {});
  const reverse = () =>
    confirm("¿Deshacer el último pago y recuperar el apartado utilizado?") &&
    save(() => saveCard(d, undoPayment(c, s.close)), cardPath(c));
  const [mode, open] = useState("");
  const [value, set] = useState(0);
  const [date, setDate] = useState(today());
  const [place, choose] = useState(d.places.find((p) => p.active)!.id);
  const { byPlace } = balances(d);
  const save = useSave();
  const remaining = s.amount - s.reserved;
  const suggested = Math.ceil(
    remaining / Math.max(1, monthNumber(s.due) - monthNumber(today()) + 1),
  );
  const reserve = mode === "reserve";
  const earliest = s.lines.reduce(
    (a, l) => (a > l.purchase.date ? a : l.purchase.date),
    "",
  );
  function update(corrected?: number) {
    if (
      !reserve &&
      corrected === 0 &&
      !confirm("¿Dejar esta factura en $0? Se quitará su monto de la deuda.")
    )
      return;
    if (
      !reserve &&
      (corrected ?? s.original) < s.reserved &&
      !confirm("Se reducirá el apartado al nuevo monto. ¿Continuar?")
    )
      return;
    const patch = reserve
      ? { reserved: value }
      : { corrected, reserved: Math.min(s.reserved, corrected ?? s.original) };
    save(async () => {
      await saveCard(d, amend(c, s.close, patch));
      open("");
    });
  }
  return (
    <>
      <Back title="Factura de tarjeta" to={cardPath(c)} />
      <section className="panel billinfo">
        <small>{cardName(c)}</small>
        <div className="billhead">
          <small>Cierre {displayDate(s.close)}</small>
          <small
            className={s.payment ? "green" : s.due < today() ? "late" : "blue"}
          >
            {state(s)}
          </small>
        </div>
        <strong>{money(s.payment ? s.billed : s.amount)}</strong>
        {s.paid > 0 && (
          <small>
            Facturado {money(s.billed)} · Abonado{" "}
            {money(s.payment ? s.billed : s.paid)}
          </small>
        )}
        <small>Vencimiento · {displayDate(s.due)}</small>
        {s.corrected !== undefined && (
          <small className="blue">
            Monto corregido · Calculado {money(s.original)}
          </small>
        )}
      </section>
      {s.payment ? (
        <>
          <p>
            Pago registrado el {displayDate(s.payment.date)} desde{" "}
            {d.places.find((p) => p.id === s.payment?.place)?.name}. No suma
            otro gasto.
          </p>
          <button
            className="danger"
            onClick={() =>
              confirm(
                "¿Devolver el dinero al lugar de origen y restablecer el apartado anterior?",
              ) && save(() => saveCard(d, undoPayment(c, s.close)), cardPath(c))
            }
          >
            Deshacer pago
          </button>
        </>
      ) : (
        <>
          {s.amount > 0 && (
            <section className="panel reserve">
              <div className="billhead">
                <b>Apartado · {money(s.reserved)}</b>
                <button
                  className="text"
                  onClick={() => {
                    set(s.reserved);
                    open("reserve");
                  }}
                >
                  {s.reserved ? "Modificar" : "Apartar"}
                </button>
              </div>
              <progress max={s.amount} value={s.reserved} />
              <small>
                {remaining
                  ? "Sugerencia mensual · " + money(suggested)
                  : "Monto cubierto"}
              </small>
            </section>
          )}
          {mode === "pay" ? (
            <>
              <label>
                Pagar desde
                <select value={place} onChange={(e) => choose(e.target.value)}>
                  {d.places
                    .filter((p) => p.active)
                    .map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.name} · {money(byPlace.get(p.id)!)}
                      </option>
                    ))}
                </select>
              </label>
              <DateField title="Fecha de pago" date={date} set={setDate} />
              <Amount title="Monto a pagar" value={amount} set={payAmount} />
              <button className="text" onClick={() => payAmount(s.amount)}>
                Pagar todo · {money(s.amount)}
              </button>
              {amount > s.amount ? (
                <p className="late">El pago supera el saldo pendiente.</p>
              ) : (
                <p>Quedarán pendientes {money(s.amount - amount)}.</p>
              )}
              <p>
                Se descontarán {money(amount)} del lugar elegido y se liberarán
                {money(Math.min(amount, s.reserved))} del apartado. Es un
                registro local. Debes pagar al banco por separado.
              </p>
              {byPlace.get(place)! < amount && (
                <p className="late">El lugar quedará con saldo negativo.</p>
              )}
              {date && date < earliest && (
                <p className="late">
                  El pago debe ser desde el {displayDate(earliest)}, fecha de la
                  última compra.
                </p>
              )}
              <button
                className="primary"
                disabled={
                  !amount ||
                  amount > s.amount ||
                  !date ||
                  date > today() ||
                  date < earliest
                }
                onClick={() =>
                  save(
                    () => saveCard(d, settle(c, s.close, place, date, amount)),
                    cardPath(c),
                  )
                }
              >
                Confirmar pago
              </button>
            </>
          ) : mode ? (
            <>
              <Amount
                title={reserve ? "Total a dejar apartado" : "Monto facturado"}
                value={value}
                set={set}
              />
              <p>
                {reserve
                  ? "Indica el total reservado. Usa cero para liberarlo."
                  : "Este monto reemplaza el cálculo de este cierre y ajusta la deuda y el cupo. Las compras se conservan."}
              </p>
              <button
                className="primary"
                disabled={reserve && value > s.amount}
                onClick={() => update(value)}
              >
                {reserve ? "Guardar apartado" : "Guardar corrección"}
              </button>
              {!reserve && s.corrected !== undefined && (
                <button className="text wide" onClick={() => update()}>
                  Restablecer monto calculado
                </button>
              )}
            </>
          ) : (
            <>
              {s.amount > 0 && (
                <button
                  className="primary"
                  onClick={() => {
                    payAmount(s.amount);
                    open("pay");
                  }}
                >
                  Registrar pago
                </button>
              )}
              {s.paid ? (
                <button className="text wide" onClick={reverse}>
                  Deshacer último abono
                </button>
              ) : (
                <button
                  className="text wide"
                  onClick={() => {
                    set(s.amount);
                    open("edit");
                  }}
                >
                  Corregir monto facturado
                </button>
              )}
            </>
          )}
          {mode && (
            <button className="text wide" onClick={() => open("")}>
              Cancelar
            </button>
          )}
        </>
      )}
      {!s.payment && s.amount > 0 && (
        <CalendarButton
          id={"tarjeta-" + (c.id ?? "") + s.close}
          name={c.name ?? "tarjeta de crédito"}
          date={s.due}
        />
      )}
      {history.length > 0 && (
        <>
          <h2>Pagos registrados</h2>
          {history.map((p, i) => (
            <div className="entry panel" key={i}>
              <div>
                {d.places.find((x) => x.id === p.place)?.name}
                <small>{displayDate(p.date)}</small>
              </div>
              <b>{money(p.amount)}</b>
            </div>
          ))}
        </>
      )}
      <h2>Detalle de la factura</h2>
      {s.lines.map((l) => (
        <Link
          key={l.purchase.id}
          className="entry panel"
          to={purchase(l.purchase.id)}
        >
          <div>
            {l.purchase.name}
            <small>
              {displayDate(l.purchase.date)} · Cuota {l.number} de{" "}
              {l.purchase.count}
            </small>
          </div>
          <b>{money(l.amount)}</b>
        </Link>
      ))}
    </>
  );
}
