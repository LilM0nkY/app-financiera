import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import {
  Banknote,
  Landmark,
  PiggyBank,
  Wallet,
  ChevronLeft,
  Check,
} from "lucide-react";
import { money, type Place } from "./model";

export const LastPlace = createContext<string | undefined>(undefined);
export function useDefaultPlace(places: Place[]) {
  const last = useContext(LastPlace);
  return (
    places.find((p) => p.active && p.id === last)?.id ??
    places.find((p) => p.active)!.id
  );
}
export const placeIcon = (id: string) =>
  ({ l0: Banknote, l1: Landmark, l2: PiggyBank })[id] || Wallet;
export function PlaceButtons({
  title,
  options,
  value,
  choose,
  balances,
}: {
  title: string;
  options: Place[];
  value: string;
  choose: (id: string) => void;
  balances?: Map<string, number>;
}) {
  return (
    <fieldset className="choices">
      <legend>{title}</legend>
      <div>
        {options.map((p) => {
          const Icon = placeIcon(p.id);
          return (
            <button
              type="button"
              key={p.id}
              aria-pressed={value === p.id}
              onClick={() => choose(p.id)}
            >
              <Icon size={17} />
              <span>
                {p.name}
                {balances && <small>{money(balances.get(p.id) ?? 0)}</small>}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
export function useSaving() {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  async function once(action: () => Promise<unknown>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return { once, busy };
}
export function saved() {
  window.dispatchEvent(new Event("movement-saved"));
}
export function SavedNotice() {
  const [shown, show] = useState(false);
  useEffect(() => {
    let timer: number;
    const flash = () => {
      show(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => show(false), 1700);
    };
    window.addEventListener("movement-saved", flash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("movement-saved", flash);
    };
  }, []);
  return (
    <div role="status">
      {shown && (
        <span className="savedNotice">
          <Check size={18} />
          Guardado correctamente
        </span>
      )}
    </div>
  );
}

export function useKeyboard() {
  useLayoutEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const root = document.documentElement;
    const resize = () => {
      const gap = window.innerHeight - v.height - v.offsetTop;
      if (gap > 90 && v.scale === 1)
        root.style.setProperty("--keyboard", gap + "px");
      else root.style.removeProperty("--keyboard");
    };
    resize();
    v.addEventListener("resize", resize);
    v.addEventListener("scroll", resize);
    return () => {
      v.removeEventListener("resize", resize);
      v.removeEventListener("scroll", resize);
      root.style.removeProperty("--keyboard");
    };
  }, []);
}

// Only keep recent screen state in memory while the app is unlocked.
type Visit = { from?: string; y: number; fields: Map<string, unknown> };
export const createVisits = () => new Map<string, Visit>();
export const Visits = createContext(createVisits());
export function usePageState<T>(name: string, initial: T) {
  const visits = useContext(Visits);
  const { key } = useLocation();
  const action = useNavigationType();
  const field = key + ":" + name;
  const [local, set] = useState(() => ({
    field,
    value: (visits.get(key)?.fields.get(name) as T) ?? initial,
  }));
  if (local.field !== field)
    set({
      field,
      value:
        action === "REPLACE" && name === "report"
          ? local.value
          : ((visits.get(key)?.fields.get(name) as T) ?? initial),
    });
  useLayoutEffect(() => {
    visits.get(key)?.fields.set(name, local.value);
  }, [visits, key, name, local.value]);
  return [local.value, (value: T) => set({ field, value })] as const;
}
export function useVisit() {
  const visits = useContext(Visits);
  const { key, pathname } = useLocation();
  const action = useNavigationType();
  const previous = useRef<{ key: string; pathname: string }>(undefined);
  useLayoutEffect(() => {
    const old = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = old;
    };
  }, []);
  useLayoutEffect(() => {
    const prev = previous.current;
    const replaced =
      action === "REPLACE" && prev?.pathname === pathname
        ? visits.get(prev.key)
        : undefined;
    const visit = visits.get(key) ??
      replaced ?? {
        from:
          action === "PUSH" && prev?.pathname !== pathname
            ? prev?.pathname
            : undefined,
        y: 0,
        fields: new Map(),
      };
    visits.set(key, visit);
    if (visits.size > 60) visits.delete(visits.keys().next().value!);
    previous.current = { key, pathname };
    if (!replaced) window.scrollTo(0, action === "POP" ? visit.y : 0);
    const remember = () => {
      visit.y = window.scrollY;
    };
    window.addEventListener("scroll", remember);
    return () => window.removeEventListener("scroll", remember);
  }, [key, action, pathname, visits]);
}
export function useReturn() {
  const visits = useContext(Visits);
  const { key } = useLocation();
  const nav = useNavigate();
  return (fallback: string, allowed?: string[]) => {
    const from = visits.get(key)?.from;
    if (from && (!allowed || allowed.includes(from))) nav(-1);
    else nav(fallback, { replace: true });
  };
}
export function BackButton({ to = "/" }: { to?: string }) {
  const back = useReturn();
  return (
    <button
      type="button"
      className="circle"
      aria-label="Volver"
      onClick={() => back(to)}
    >
      <ChevronLeft />
    </button>
  );
}
