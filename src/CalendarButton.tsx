import { CalendarPlus } from "lucide-react";
import { exportReminder, type Reminder } from "./calendar";
import { today } from "./model";
export function CalendarButton(r: Reminder) {
  const alarm = new Date(r.date + "T09:00:00");
  alarm.setDate(alarm.getDate() - 1);
  const late = alarm.getTime() <= Date.now();
  return (
    <div className="calendarAction">
      <button
        className="text wide"
        onClick={() =>
          exportReminder(r).catch(() =>
            alert("No se pudo generar el archivo de calendario."),
          )
        }
      >
        <CalendarPlus size={18} />
        Agregar al calendario
      </button>
      <small>
        {late
          ? r.date < today()
            ? "Fecha pasada. El archivo conserva el vencimiento original."
            : "El aviso previo ya pasó. Ajusta la hora al importar."
          : "Evento a las 09:00 con aviso un día antes."}{" "}
        Confirma el evento en Calendario.
      </small>
    </div>
  );
}
