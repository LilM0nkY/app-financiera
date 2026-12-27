import { useState, useRef, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { LockKeyhole, Download, Upload, Table2 } from "lucide-react";
import { backupText, sendFile, restore } from "./db";
import { isEncrypted, seal, unseal } from "./protection";
import { Secret, usePrivacy } from "./Privacy";
import { spreadsheet } from "./spreadsheet";
import { today, type Data } from "./model";
import { BackupNotice } from "./Personalize";
const json = (raw: string, prefix: string) =>
  new File([raw], prefix + today() + ".json", { type: "application/json" });
export default function Files({ d }: { d: Data }) {
  const { locked } = usePrivacy();
  const anchor = useRef<HTMLHeadingElement>(null);
  const { search } = useLocation();
  useEffect(() => {
    if (search === "?respaldo") anchor.current?.scrollIntoView();
  }, [search]);
  const [mode, choose] = useState("");
  const [password, set] = useState(""),
    [again, repeat] = useState("");
  const [pending, load] = useState<File>();
  const [prepared, ready] = useState<{ file: File; data: Data }>();
  const [busy, wait] = useState(false),
    [error, warn] = useState("");
  const [kind, kindOf] = useState<"movimientos" | "resumen">("movimientos");
  const [period, select] = useState("");
  const [month, pick] = useState(today().slice(0, 7));
  const generation = useRef(0);
  const errorRef = useRef<HTMLParagraphElement>(null);
  function reset(action = "") {
    choose(action);
    set("");
    repeat("");
    load(undefined);
    ready(undefined);
    warn("");
  }
  useEffect(() => {
    if (locked) {
      generation.current++;
      reset();
    }
  }, [locked]);
  async function run(fn: () => Promise<unknown>) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message);
      requestAnimationFrame(() =>
        errorRef.current?.scrollIntoView({ block: "center" }),
      );
    } finally {
      wait(false);
    }
  }
  async function importFile(file: File) {
    const id = generation.current;
    const raw = await file.text();
    if (id !== generation.current || locked) {
      load(file);
      return;
    }
    let protectedFile = false;
    try {
      protectedFile = isEncrypted(raw);
    } catch {
      /* restore reports invalid JSON */
    }
    if (protectedFile) {
      reset("decrypt");
      load(file);
    } else await restore(d, raw);
  }
  useEffect(() => {
    if (!locked && pending && !mode) {
      load(undefined);
      void run(() => importFile(pending));
    }
  }, [locked, pending, mode]);
  return (
    <>
      <h2 ref={anchor}>Respaldo</h2>
      <BackupNotice d={d} settings />
      <section className="panel protection files">
        <div className="secureRow">
          <LockKeyhole size={20} />
          <div>
            <b>Respaldo cifrado</b>
            <small>JSON protegido con contraseña</small>
          </div>
        </div>
        {!mode ? (
          <button className="primary" onClick={() => reset("encrypt")}>
            Crear respaldo cifrado
          </button>
        ) : (
          <>
            {prepared ? (
              <>
                <p>Copia cifrada lista. Elige dónde guardarla.</p>
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() =>
                    run(async () => {
                      if (backupText(d) !== backupText(prepared.data)) {
                        reset();
                        throw Error(
                          "Los datos cambiaron. Prepara una copia nueva.",
                        );
                      }
                      if (await sendFile(prepared.file, d)) reset();
                    })
                  }
                >
                  Guardar archivo cifrado
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const id = generation.current;
                  void run(async () => {
                    if (mode === "encrypt") {
                      if (password !== again)
                        throw Error("Las contraseñas no coinciden.");
                      const encoded = await seal(backupText(d), password);
                      if (id === generation.current) {
                        ready({
                          file: json(encoded, "respaldo-cifrado-"),
                          data: d,
                        });
                        set("");
                        repeat("");
                      }
                    } else if (pending) {
                      const raw = await unseal(await pending.text(), password);
                      if (id === generation.current) {
                        await restore(d, raw);
                        reset();
                      }
                    }
                  });
                }}
              >
                <p>
                  {mode === "encrypt"
                    ? "Usa una contraseña distinta del PIN, de al menos 12 caracteres. Sin ella no podrás recuperar esta copia."
                    : "Ingresa la contraseña del archivo. Te pediremos confirmación antes de reemplazar tus datos."}
                </p>
                <Secret
                  title="Contraseña del respaldo"
                  value={password}
                  set={set}
                  current={mode === "decrypt"}
                />
                {mode === "encrypt" && (
                  <Secret
                    title="Repetir contraseña"
                    value={again}
                    set={repeat}
                  />
                )}
                <button className="primary" disabled={busy || !password}>
                  {busy
                    ? "Procesando…"
                    : mode === "encrypt"
                      ? "Preparar archivo"
                      : "Descifrar respaldo"}
                </button>
              </form>
            )}
            <button
              className="text wide"
              disabled={busy}
              onClick={() => reset()}
            >
              Cancelar
            </button>
          </>
        )}
        {error && (
          <p role="alert" ref={errorRef} className="late">
            {error}
          </p>
        )}
      </section>
      <label className="import">
        <Upload size={18} />
        Importar respaldo
        <input
          type="file"
          disabled={busy}
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) {
              reset();
              if (locked) load(file);
              else void run(() => importFile(file));
            }
          }}
        />
      </label>
      <button
        className="text wide"
        disabled={busy}
        onClick={() => run(() => sendFile(json(backupText(d), "respaldo-"), d))}
      >
        <Download size={17} />
        Exportar JSON sin cifrar
      </button>
      <p>
        Cualquier persona con el JSON sin cifrar podrá leer todos tus datos. El
        PIN se queda en este dispositivo.
      </p>
      <h2>Exportar para Excel</h2>
      <section className="panel protection">
        <div className="tabs">
          {(["movimientos", "resumen"] as const).map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => kindOf(k)}>
              {k === "resumen" ? "Resumen mensual" : "Movimientos"}
            </button>
          ))}
        </div>
        <label>
          Período
          <select value={period} onChange={(e) => select(e.target.value)}>
            <option value="">Todo el historial</option>
            <option value="month">Elegir mes</option>
          </select>
        </label>
        {period && (
          <label>
            Mes a exportar
            <input
              type="month"
              required
              value={month}
              onChange={(e) => pick(e.target.value)}
            />
          </label>
        )}
        <p>
          El CSV no está cifrado. Sirve para consultar tus datos y no permite
          restaurar la app.
        </p>
        <button
          className="primary"
          disabled={
            busy || (!!period && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
          }
          onClick={() =>
            run(() =>
              sendFile(
                new File(
                  [spreadsheet(d, kind, period ? month : "")],
                  kind + "-" + (period ? month : today()) + ".csv",
                  { type: "text/csv;charset=utf-8" },
                ),
              ),
            )
          }
        >
          <Table2 size={18} />
          Exportar CSV
        </button>
      </section>
    </>
  );
}
