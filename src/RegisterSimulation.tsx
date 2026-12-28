import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CategoryButtons } from "./Personalize";
import { saved, useSaving } from "./Daily";
import { saveEntry } from "./db";
import { displayDate, money, today, type Data } from "./model";
import { firstPlace, validParts, type Part } from "./payments";
import { paymentMethods } from "./simulation";
import type { PlannedExpense } from "./planning";
import "./register.css";

type Props = {
  d: Data;
  amount: number;
  date: string;
  parts: Part[];
  planned?: PlannedExpense;
  destination?: string;
};

export function RegisterSimulation({
  d,
  amount,
  date,
  parts,
  planned,
  destination,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [category, setCat] = useState("Otros");
  const [description, setDescription] = useState(planned?.name ?? "");
  const { once, busy } = useSaving();
  const nav = useNavigate();
  const methods = paymentMethods(d);
  const rows = parts.map((p) => ({
    ...p,
    method: methods.find((m) => m.key === p.key),
  }));
  if (date > today())
    return <p>Podrás registrar la compra el {displayDate(date)}.</p>;
  if (!validParts(parts, amount) || rows.some((r) => !r.method)) return null;
  async function register() {
    if (
      rows.some((r) => r.method?.card && r.amount > r.method.balance) &&
      !confirm(
        "La compra superará el cupo de una tarjeta. ¿Registrar de todas formas?",
      )
    )
      return;
    const place = firstPlace(parts);
    try {
      await saveEntry(
        d,
        {
          id: crypto.randomUUID(),
          kind: "Gasto",
          created: Date.now(),
          date,
          amount,
          place,
          category,
          ...(parts.length > 1 || !place ? { parts } : {}),
          ...(description.trim() ? { description: description.trim() } : {}),
        },
        planned?.id,
      );
      dialog.current?.close();
      saved();
      nav(destination ?? (planned ? "/plan" : "/historial"), { replace: true });
    } catch (error) {
      alert(
        error instanceof Error ? error.message : "No se pudo guardar el gasto.",
      );
    }
  }
  return (
    <>
      <button
        type="button"
        className="primary"
        onClick={() => dialog.current?.showModal()}
      >
        Registrar gasto
      </button>
      <dialog
        className="reviewExpense"
        ref={dialog}
        aria-labelledby="reviewTitle"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void once(register);
          }}
        >
          <h2 id="reviewTitle">Confirmar gasto</h2>
          <section>
            <div className="billhead">
              <strong>{money(amount)}</strong>
              <small>{displayDate(date)}</small>
            </div>
            {rows.map((r) => (
              <div className="billhead" key={r.key}>
                <span>
                  {r.method?.name}
                  {r.method?.card && (
                    <small>
                      {(r.count ?? 1) > 1 ? r.count + " cuotas" : "1 cuota"}
                    </small>
                  )}
                </span>
                <b>{money(r.amount)}</b>
              </div>
            ))}
          </section>
          {planned && <p>Al guardar, este gasto reemplazará la previsión.</p>}
          <CategoryButtons d={d} category={category} setCat={setCat} />
          <label>
            Descripción (opcional)
            <input
              aria-label="Descripción"
              maxLength={120}
              placeholder="Comercio o motivo"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <button className="primary" disabled={busy}>
            Guardar gasto
          </button>
          <button
            type="button"
            className="text wide"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Cancelar
          </button>
        </form>
      </dialog>
    </>
  );
}
