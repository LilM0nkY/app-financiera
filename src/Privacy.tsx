import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { LockKeyhole, EyeOff, ShieldCheck } from "lucide-react";
import { checkPin, readPrivacy, hideOnOpen } from "./db";
import { initialPrivacy } from "./protection";
import "./privacy.css";
const Context = createContext({
  settings: initialPrivacy,
  locked: false,
  lock: () => {},
});
export const usePrivacy = () => useContext(Context);
export function Secret({
  title,
  value,
  set,
  numeric = false,
  current = false,
}: {
  title: string;
  value: string;
  set: (s: string) => void;
  numeric?: boolean;
  current?: boolean;
}) {
  return (
    <label>
      {title}
      <input
        aria-label={title}
        type="password"
        required
        autoComplete={
          numeric ? "off" : current ? "current-password" : "new-password"
        }
        inputMode={numeric ? "numeric" : undefined}
        maxLength={numeric ? 6 : undefined}
        value={value}
        onChange={(e) =>
          set(numeric ? e.target.value.replace(/\D/g, "") : e.target.value)
        }
      />
    </label>
  );
}
export function PrivacyGate({ children }: { children: ReactNode }) {
  const settings = useLiveQuery(readPrivacy);
  const [session, allow] = useState<string>();
  const [input, set] = useState("");
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const generation = useRef(0);
  const hash = settings?.pin?.hash;
  const locked = !!hash && hash !== session;
  const [mounted, markMounted] = useState(false);
  useEffect(() => {
    if (settings && !locked) markMounted(true);
  }, [settings, locked]);
  function lock() {
    generation.current++;
    allow(undefined);
    set("");
    warn("");
  }
  useEffect(() => {
    if (!hash) {
      allow(undefined);
      return;
    }
    let timer: number;
    const stop = () => {
      clearTimeout(timer);
      flushSync(lock);
    };
    const hide = () => {
      if (document.hidden) stop();
    };
    const activity = () => {
      clearTimeout(timer);
      if (!locked) timer = window.setTimeout(stop, 300000);
    };
    activity();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pointerdown", activity);
    window.addEventListener("keydown", activity);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pointerdown", activity);
      window.removeEventListener("keydown", activity);
    };
  }, [hash, locked]);
  if (!settings) return null;

  return (
    <Context.Provider value={{ settings, lock, locked }}>
      {locked && (
        <main className="pinScreen">
          <section>
            <div className="shield">
              <LockKeyhole size={30} />
            </div>
            <h1>Mi saldo</h1>
            <p>Ingresa tu PIN para continuar.</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                const id = generation.current;
                wait(true);
                warn("");
                try {
                  const token = await checkPin(settings, input);
                  if (id === generation.current && !document.hidden)
                    allow(token);
                } catch (e) {
                  warn((e as Error).message);
                } finally {
                  wait(false);
                  set("");
                }
              }}
            >
              <Secret title="PIN de acceso" value={input} set={set} numeric />
              {error && (
                <p className="late" role="alert">
                  {error}
                </p>
              )}
              <button className="primary" disabled={input.length !== 6 || busy}>
                Desbloquear
              </button>
            </form>
            <details>
              <summary>¿Olvidaste tu PIN?</summary>
              <p>
                El PIN no se puede recuperar. Si tienes un respaldo, puedes
                importarlo en otro navegador o dispositivo. No borres los datos
                de esta app.
              </p>
            </details>
          </section>
        </main>
      )}
      {(mounted || !locked) && (
        <div hidden={locked} inert={locked}>
          {children}
        </div>
      )}
    </Context.Provider>
  );
}
export function PrivacySettings() {
  const { settings, lock, locked } = usePrivacy();
  const [mode, open] = useState("");
  const [old, current] = useState(""),
    [pin, next] = useState(""),
    [again, repeat] = useState("");
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  function reset(action = "") {
    current("");
    next("");
    repeat("");
    warn("");
    open(action);
  }
  useEffect(() => {
    reset();
  }, [locked, settings.pin?.hash]);
  const enabled = !!settings.pin;
  return (
    <>
      <h2>Privacidad</h2>
      <section className="panel protection">
        <div className="secureRow">
          <ShieldCheck />
          <div>
            <b>Bloqueo con PIN</b>
            <small>
              {enabled
                ? "Activo · al salir o tras 5 min sin uso"
                : "Desactivado en este dispositivo"}
            </small>
          </div>
        </div>
        {!mode ? (
          <>
            {enabled && (
              <button className="primary" onClick={lock}>
                <LockKeyhole size={16} />
                Bloquear ahora
              </button>
            )}
            <div className="pinActions">
              <button className="text" onClick={() => reset("set")}>
                {enabled ? "Cambiar PIN" : "Activar PIN"}
              </button>
              {enabled && (
                <button className="danger" onClick={() => reset("remove")}>
                  Desactivar PIN
                </button>
              )}
            </div>
          </>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              if (pin !== again) return warn("Los PIN no coinciden.");
              wait(true);
              try {
                await checkPin(settings, old, mode === "remove" ? "" : pin);
                reset();
              } catch (e) {
                warn((e as Error).message);
              } finally {
                wait(false);
              }
            }}
          >
            {enabled && (
              <Secret title="PIN actual" numeric value={old} set={current} />
            )}
            {mode === "set" && (
              <>
                <p>
                  El PIN protege la pantalla. Los datos locales siguen sin
                  cifrar. Guarda antes un respaldo, porque no podrás recuperar
                  un PIN olvidado.
                </p>
                <Secret
                  title="Nuevo PIN de 6 dígitos"
                  numeric
                  value={pin}
                  set={next}
                />
                <Secret
                  title="Repetir PIN"
                  numeric
                  value={again}
                  set={repeat}
                />
              </>
            )}
            <button
              className="primary"
              disabled={
                busy ||
                (enabled && old.length !== 6) ||
                (mode === "set" && (pin.length !== 6 || again.length !== 6))
              }
            >
              {mode === "set" ? "Guardar PIN" : "Confirmar desactivación"}
            </button>
            <button type="button" className="text wide" onClick={() => reset()}>
              Cancelar
            </button>
          </form>
        )}
        {error && (
          <p className="late" role="alert">
            {error}
          </p>
        )}
        <button
          className="secureRow shieldSwitch"
          role="switch"
          aria-checked={settings.hide}
          onClick={() =>
            hideOnOpen(!settings.hide).catch(() =>
              warn("No se pudo cambiar la preferencia."),
            )
          }
        >
          <EyeOff size={19} />
          Ocultar montos al abrir Inicio
          <span />
        </button>
      </section>
    </>
  );
}
