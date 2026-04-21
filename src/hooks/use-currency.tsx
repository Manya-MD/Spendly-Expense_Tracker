import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";

export interface CurrencyInfo {
  code: string;
  symbol: string;
  label: string;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: "INR", symbol: "₹", label: "Indian Rupee" },
  { code: "USD", symbol: "$", label: "US Dollar" },
  { code: "EUR", symbol: "€", label: "Euro" },
  { code: "GBP", symbol: "£", label: "British Pound" },
  { code: "JPY", symbol: "¥", label: "Japanese Yen" },
  { code: "AUD", symbol: "A$", label: "Australian Dollar" },
  { code: "CAD", symbol: "C$", label: "Canadian Dollar" },
  { code: "AED", symbol: "د.إ", label: "UAE Dirham" },
  { code: "SGD", symbol: "S$", label: "Singapore Dollar" },
];

interface CurrencyContextValue {
  code: string;
  symbol: string;
  rate: number; // 1 INR = `rate` selected currency
  setCode: (code: string) => void;
  format: (amountInINR: number, opts?: { decimals?: number }) => string;
  convert: (amountInINR: number) => number;
  loading: boolean;
}

const CurrencyContext = createContext<CurrencyContextValue | undefined>(undefined);

const STORAGE_KEY = "spendly:currency";
const RATE_CACHE_KEY = "spendly:fx-rates";
const RATE_TTL_MS = 1000 * 60 * 60 * 12; // 12h

interface CachedRates {
  fetchedAt: number;
  base: string;
  rates: Record<string, number>;
}

async function fetchRates(): Promise<CachedRates | null> {
  try {
    // Free, no key: open.er-api.com (base = INR)
    const res = await fetch("https://open.er-api.com/v6/latest/INR");
    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.rates) return null;
    return { fetchedAt: Date.now(), base: "INR", rates: json.rates };
  } catch {
    return null;
  }
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [code, setCodeState] = useState<string>("INR");
  const [rates, setRates] = useState<Record<string, number>>({ INR: 1 });
  const [loading, setLoading] = useState(false);

  // Hydrate
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) setCodeState(stored);

    const cached = localStorage.getItem(RATE_CACHE_KEY);
    if (cached) {
      try {
        const parsed: CachedRates = JSON.parse(cached);
        if (Date.now() - parsed.fetchedAt < RATE_TTL_MS) {
          setRates(parsed.rates);
          return;
        }
      } catch {
        /* ignore */
      }
    }

    setLoading(true);
    fetchRates().then((r) => {
      if (r) {
        setRates(r.rates);
        localStorage.setItem(RATE_CACHE_KEY, JSON.stringify(r));
      }
      setLoading(false);
    });
  }, []);

  const setCode = useCallback((c: string) => {
    setCodeState(c);
    if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY, c);
  }, []);

  const info = CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
  const rate = rates[code] ?? 1;

  const convert = useCallback((amountInINR: number) => amountInINR * rate, [rate]);

  const format = useCallback(
    (amountInINR: number, opts?: { decimals?: number }) => {
      const converted = amountInINR * rate;
      const decimals = opts?.decimals ?? (code === "JPY" ? 0 : 2);
      const formatted = converted.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
      return `${info.symbol}${formatted}`;
    },
    [rate, code, info.symbol]
  );

  return (
    <CurrencyContext.Provider value={{ code, symbol: info.symbol, rate, setCode, format, convert, loading }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used within CurrencyProvider");
  return ctx;
}
