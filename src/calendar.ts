// Fold physical lines to 75 octets without breaking UTF-8 characters.
function fold(line: string) {
  const encoder = new TextEncoder();
  let result = "",
    length = 0;
  for (const c of line) {
    const size = encoder.encode(c).length;
    if (length + size > 75) {
      result += "\r\n ";
      length = 1;
    }
    result += c;
    length += size;
  }
  return result;
}
function escapeText(name: string) {
  return name
    .replace(/\\/g, "\\\\")
    .replace(/\r\n?|\n/g, "\\n")
    .replace(/([,;])/g, "\\$1");
}
export type Reminder = { id: string; name: string; date: string };
export function eventText({ id, name, date }: Reminder, now = new Date()) {
  const day = date.replaceAll("-", "");
  const stamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const title = "Pagar " + escapeText(name);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mi saldo//Pagos//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    "UID:" + id + "-" + day + "@mi-saldo.local",
    "DTSTAMP:" + stamp,
    "DTSTART:" + day + "T090000",
    "DTEND:" + day + "T091500",
    "SUMMARY:" + title,
    "CLASS:PRIVATE",
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "TRIGGER:-P1D",
    "ACTION:DISPLAY",
    "DESCRIPTION:" + title,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
export async function exportReminder(r: Reminder) {
  const file = new File([eventText(r)], "pago-" + r.date + ".ics", {
    type: "text/calendar",
  });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
  }
  const a = document.createElement("a");
  a.download = file.name;
  a.href = URL.createObjectURL(file);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
