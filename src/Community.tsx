import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { QRCodeCanvas } from "qrcode.react";
import {
  ArrowRight,
  ChevronRight,
  Share,
  Copy,
  ShieldCheck,
  ArrowLeftRight,
  Wallet,
  CalendarDays,
  BookOpen,
  Users,
  Check,
  UserRound,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { Back, useSave } from "./Accounts";
import { updateDevice } from "./db";
import { Brand, NameField, PrivacyNotice, Install } from "./Welcome";
import { release, publicLink, type Device } from "./intro";
import { money } from "./model";

const lessons = [
  {
    title: "Registra un gasto",
    icon: Wallet,
    question:
      "Tienes $20.000 y compras comida por $3.000 en efectivo. ¿Qué eliges en Agregar?",
    options: ["Gasto", "Ajuste"],
    correct: 0,
    tip: "Los ajustes se usan para corregir saldos. Una compra es un gasto.",
    explain:
      "Elige Comida y Efectivo. El gasto aparece en Historial y en el resumen mensual.",
    amount: 17000,
  },
  {
    title: "Mueve tu dinero",
    icon: ArrowLeftRight,
    question: "Pasas $5.000 de Efectivo a Ahorro. ¿Cómo lo registras?",
    options: ["Gasto", "Traspaso"],
    correct: 1,
    tip: "El dinero sigue siendo tuyo. Usa Traspaso para cambiarlo de lugar.",
    explain:
      "El total sigue igual. En Inicio, toca Traspasar y elige el origen y el destino.",
    amount: 17000,
  },
  {
    title: "Anticipa tus pagos",
    icon: CalendarDays,
    question:
      "Te quedan $17.000 y tienes una cuenta pendiente de $4.000 este mes. ¿Cuánto tienes disponible?",
    options: ["$13.000", "$17.000"],
    correct: 0,
    tip: "Resta el pago pendiente del total para saber cuánto puedes gastar.",
    explain:
      "En Cuentas puedes pagarla o apartar dinero. El disponible ya considera ese pago una sola vez.",
    amount: 13000,
  },
  {
    title: "Protege tus datos",
    icon: ShieldCheck,
    question:
      "Vas a cambiar de teléfono. ¿Qué necesitas para llevar tus movimientos?",
    options: ["El enlace", "Un respaldo"],
    correct: 1,
    tip: "El enlace solo abre la app. Necesitas el archivo de respaldo para trasladar tus datos.",
    explain:
      "Crea un respaldo cifrado en Ajustes e impórtalo en el otro teléfono. Guarda la contraseña por separado.",
  },
];
function Guide() {
  const [step, go] = useState(0),
    [answer, choose] = useState<number>();
  const l = lessons[step],
    correct = answer === l.correct;
  return (
    <>
      <Back title="Primeros pasos" to="/" />
      <div className="guideDots">
        {lessons.map((item, i) => (
          <i key={item.title} className={i <= step ? "filled" : ""} />
        ))}
      </div>
      <small>
        Práctica {step + 1} de {lessons.length} · Sin cambios en tu dinero
      </small>
      <section className="panel practice">
        <span className="icon">
          <l.icon size={23} />
        </span>
        <h2>{l.title}</h2>
        <p>{l.question}</p>
        <div className="tabs">
          {l.options.map((s, i) => (
            <button
              key={s}
              aria-pressed={answer === i}
              onClick={() => choose(i)}
            >
              {s}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {answer !== undefined && (
            <>
              {correct && (
                <strong className="green">
                  <Check size={17} />
                  Correcto{l.amount ? " · " + money(l.amount) : ""}
                </strong>
              )}
              <p>{correct ? l.explain : l.tip}</p>
            </>
          )}
        </div>
      </section>
      {correct &&
        (step < lessons.length - 1 ? (
          <button
            className="primary"
            onClick={() => {
              choose(undefined);
              go(step + 1);
            }}
          >
            Siguiente
            <ArrowRight size={17} />
          </button>
        ) : (
          <Link className="primary" to="/">
            Terminar tutorial
          </Link>
        ))}
      {(!correct || step < lessons.length - 1) && (
        <Link className="text wide" to="/">
          Salir del tutorial
        </Link>
      )}
    </>
  );
}
function ShareApp() {
  const [status, notify] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(publicLink);
      notify("Enlace copiado.");
    } catch {
      notify("Mantén presionado el enlace para copiarlo.");
    }
  }
  async function share() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: "Mi saldo", url: publicLink });
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copy();
    }
  }
  return (
    <>
      <Back title="Compartir la app" to="/" />
      <section className="panel shareCard">
        <Brand />
        <div className="qr">
          <QRCodeCanvas
            value={publicLink}
            size={440}
            level="M"
            marginSize={4}
            title="Enlace público de Mi saldo"
          />
        </div>
        <h2>Escanea para abrir Mi saldo</h2>
        <a href={publicLink}>{publicLink}</a>
      </section>
      <p>
        Cada persona usa sus propios datos en su dispositivo. El QR y el enlace
        solo contienen la dirección de la app.
      </p>
      {typeof navigator.share === "function" && (
        <button className="primary" onClick={share}>
          <Share size={18} />
          Compartir enlace
        </button>
      )}
      <button
        className={
          typeof navigator.share === "function" ? "text wide" : "primary"
        }
        onClick={copy}
      >
        <Copy size={17} />
        Copiar enlace
      </button>
      <p role="status">{status}</p>
      <Install />
    </>
  );
}
function Profile({ device }: { device: Device }) {
  const [name, set] = useState(device.name);
  const save = useSave();
  return (
    <>
      <Back title="Mi app" to="/ajustes" />
      <form
        className="panel profileCard"
        onSubmit={(e) => {
          e.preventDefault();
          save(() => updateDevice({ name }), "/");
        }}
      >
        <span className="icon">
          <UserRound size={22} />
        </span>
        <h2>{name.trim() ? "Hola, " + name.trim() : "Hola"}</h2>
        <NameField name={name} set={set} />
        <p>
          El nombre se usa solo para el saludo en este dispositivo. Déjalo vacío
          para quitarlo.
        </p>
        <button className="primary">Guardar nombre</button>
      </form>
      <div className="panel directory">
        <Link to="/guia">
          <BookOpen size={19} />
          Primeros pasos
          <ChevronRight size={16} />
        </Link>
        <Link to="/compartir">
          <Users size={19} />
          Compartir la app
          <ChevronRight size={16} />
        </Link>
        <Link to="/novedades">
          <Sparkles size={19} />
          Novedades
          <ChevronRight size={16} />
        </Link>
      </div>
      <h2>Privacidad e instalación</h2>
      <PrivacyNotice />
      <Install />
    </>
  );
}
function News() {
  useEffect(() => {
    void updateDevice({ seen: release }).catch(() => {});
  }, []);
  return (
    <>
      <Back title="Novedades" to="/" />
      <section className="scenery introArt">
        <h1>
          Mi saldo
          <br />
          Versión {release}
        </h1>
      </section>
      <div className="introPoint">
        <span className="icon">
          <Smartphone size={20} />
        </span>
        <div>
          <strong>Movimientos más rápidos</strong>
          <small>
            Elige categoría y lugar con un toque. Al agregar un movimiento verás
            seleccionado el último lugar que usaste.
          </small>
        </div>
      </div>
      <div className="introPoint">
        <span className="icon">
          <UserRound size={20} />
        </span>
        <div>
          <strong>Pagos más simples</strong>
          <small>
            Revisa el lugar y la fecha en el detalle de la cuenta y pulsa Pagar.
            Las tarjetas y préstamos sin configurar siguen en Menú.
          </small>
        </div>
      </div>
      <Link className="panel featureLink" to="/perfil">
        Personalizar mi nombre
        <ChevronRight size={16} />
      </Link>
      <Link className="panel featureLink" to="/guia">
        Probar el tutorial
        <ChevronRight size={16} />
      </Link>
      <Link className="panel featureLink" to="/compartir">
        Compartir la app
        <ChevronRight size={16} />
      </Link>
    </>
  );
}
export default function Community({ device }: { device: Device }) {
  const { pathname } = useLocation();
  if (pathname === "/guia") return <Guide />;
  if (pathname === "/compartir") return <ShareApp />;
  if (pathname === "/novedades") return <News />;
  return <Profile device={device} />;
}
