import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronLeft,
  Plus,
  Trash2,
  LockKeyhole,
  Wallet,
  CloudDownload,
  ChevronDown,
} from "lucide-react";
import { startDevice } from "./db";
import { money, type Data } from "./model";
import { openingData, type Opening } from "./intro";
import { today } from "./model";
import "./welcome.css";

export function Brand() {
  return (
    <div className="wordmark">
      <img
        src={import.meta.env.BASE_URL + "icon-180.png"}
        width="35"
        height="35"
        alt=""
      />
      Mi saldo
    </div>
  );
}
export function PrivacyNotice() {
  return (
    <details className="aboutDisclosure">
      <summary>
        Cómo se guardan tus datos
        <ChevronDown size={17} />
      </summary>
      <p>
        Tus registros se guardan en este navegador o en la app instalada. No se
        envían a otras personas. No necesitas una cuenta y no hay seguimiento de
        tus movimientos.
      </p>
      <p>
        Quien use la misma instalación puede ver tus datos. El PIN oculta la
        pantalla. Crea un respaldo cifrado en Ajustes para proteger una copia
        antes de cambiar de teléfono o borrar datos.
      </p>
      <p>
        Si compartes la app, se comparte solo el enlace. Los archivos CSV y los
        respaldos sin cifrar sí contienen información personal.
      </p>
    </details>
  );
}
export function Install() {
  return (
    <details className="aboutDisclosure">
      <summary>
        Instalar en iPhone
        <ChevronDown size={17} />
      </summary>
      <p>
        En Safari, abre Compartir y elige Agregar a Inicio. Activa Abrir como
        app web si aparece y toca Agregar.
      </p>
      <p>
        Antes de registrar saldos, abre Mi saldo desde el nuevo icono. La app
        instalada y Safari pueden tener datos separados.
      </p>
    </details>
  );
}
export function NameField({
  name,
  set,
}: {
  name: string;
  set: (value: string) => void;
}) {
  return (
    <label>
      Nombre o apodo (opcional)
      <input
        maxLength={24}
        autoComplete="off"
        placeholder="Cómo quieres que te saludemos"
        value={name}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}

export default function Welcome({ d }: { d: Data }) {
  const nav = useNavigate();
  const [step, go] = useState(0);
  const [name, setName] = useState("");
  const [items, setItems] = useState<Opening[]>(() =>
    d.places.map((p) => ({ ...p, amount: 0 })),
  );
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const total = items.reduce((s, r) => s + r.amount, 0);
  function edit(i: number, patch: Partial<Opening>) {
    warn("");
    setItems(items.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  }
  useEffect(() => {
    window.scrollTo(0, 0);
    warn("");
  }, [step]);
  async function finish(path: string, custom = false) {
    if (busy) return;
    wait(true);
    try {
      await startDevice(custom ? name : "", custom ? items : undefined);
      nav(path, { replace: true });
    } catch (e) {
      warn((e as Error).message);
      wait(false);
    }
  }
  return (
    <main className="appView welcome">
      {step === 0 ? (
        <>
          <Brand />
          <section className="scenery introArt">
            <h1>
              Tus finanzas,
              <br />a tu ritmo.
            </h1>
          </section>
          <div className="introPoint">
            <span className="icon">
              <Wallet size={20} />
            </span>
            <div>
              <strong>Todo en un lugar</strong>
              <small>
                Registra tus gastos, organiza pagos y sigue tus metas en pesos
                chilenos.
              </small>
            </div>
          </div>
          <div className="introPoint">
            <span className="icon">
              <LockKeyhole size={19} />
            </span>
            <div>
              <strong>Solo en este dispositivo</strong>
              <small>
                Sin cuentas ni sincronización. Guarda respaldos para no perder
                tus datos.
              </small>
            </div>
          </div>
          {!matchMedia("(display-mode: standalone)").matches && (
            <div className="installTip">
              <p>
                ¿Usas iPhone? Instala la app y ábrela desde su icono antes de
                ingresar tus saldos.
              </p>
              <Install />
            </div>
          )}
          <PrivacyNotice />
          <button className="primary" onClick={() => go(1)} disabled={busy}>
            Empezar
            <ArrowRight size={19} />
          </button>
          <button
            className="text wide"
            onClick={() => finish("/ajustes?respaldo")}
            disabled={busy}
          >
            <CloudDownload size={17} />
            Ya tengo un respaldo
          </button>
          <button
            className="wide skipIntro"
            disabled={busy}
            onClick={() => finish("/")}
          >
            Entrar sin configurar
          </button>
        </>
      ) : (
        <>
          <header>
            <button
              className="circle"
              aria-label="Volver"
              onClick={() => go(step - 1)}
            >
              <ChevronLeft />
            </button>
            <b>Configurar Mi saldo</b>
            <small>{step} de 2</small>
          </header>
          <div className="introSteps">
            <i />
            <i className={step === 2 ? "filled" : ""} />
          </div>
          {step === 1 ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  openingData(items, today());
                  go(2);
                } catch (err) {
                  warn((err as Error).message);
                }
              }}
            >
              <h1>Hazlo tuyo</h1>
              <NameField name={name} set={setName} />
              <h2>¿Dónde guardas tu dinero?</h2>
              <p>
                Puedes cambiar cada nombre. Deja el saldo en cero si prefieres
                completarlo después.
              </p>
              {items.map((item, i) => (
                <div key={item.id} className="opening panel">
                  <label>
                    Lugar {i + 1}
                    <input
                      aria-label={"Lugar " + (i + 1)}
                      required
                      maxLength={30}
                      value={item.name}
                      onChange={(e) => edit(i, { name: e.target.value })}
                    />
                  </label>
                  <label>
                    Saldo inicial
                    <input
                      aria-label={"Saldo inicial " + (i + 1)}
                      inputMode="numeric"
                      placeholder="$0"
                      value={item.amount ? money(item.amount) : ""}
                      onChange={(e) =>
                        edit(i, {
                          amount: Number(
                            e.target.value.replace(/\D/g, "").slice(0, 15),
                          ),
                        })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    disabled={items.length === 1}
                    aria-label={"Quitar lugar " + (i + 1)}
                    onClick={() => {
                      warn("");
                      setItems(items.filter((p) => p.id !== item.id));
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="text wide"
                onClick={() =>
                  setItems([
                    ...items,
                    { id: crypto.randomUUID(), name: "", amount: 0 },
                  ])
                }
              >
                <Plus size={17} />
                Agregar lugar
              </button>
              <button className="primary">
                Revisar saldos
                <ArrowRight size={18} />
              </button>
            </form>
          ) : (
            <>
              <h1>Revisa tus saldos</h1>
              <section className="panel billinfo initialReview">
                <small>Saldo total</small>
                <strong>{money(total)}</strong>
                {items.map((p) => (
                  <div key={p.id}>
                    <span>{p.name}</span>
                    <b>{money(p.amount)}</b>
                  </div>
                ))}
              </section>
              <p>
                Los saldos iniciales se registran como ajustes. No aumentan los
                ingresos del mes.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() => finish("/guia", true)}
              >
                Guardar y ver tutorial
              </button>
              <button
                className="text wide"
                disabled={busy}
                onClick={() => finish("/", true)}
              >
                Guardar e ir a Inicio
              </button>
              <button
                className="wide skipIntro"
                disabled={busy}
                onClick={() => go(1)}
              >
                Editar saldos
              </button>
            </>
          )}
        </>
      )}
      {error && (
        <p className="late" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
