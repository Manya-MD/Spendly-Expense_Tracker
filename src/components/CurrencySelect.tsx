import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CURRENCIES, useCurrency } from "@/hooks/use-currency";

export function CurrencySelect() {
  const { code, setCode } = useCurrency();
  return (
    <Select value={code} onValueChange={setCode}>
      <SelectTrigger className="h-8 w-[88px] text-xs" aria-label="Currency">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CURRENCIES.map((c) => (
          <SelectItem key={c.code} value={c.code}>
            <span className="font-medium">{c.symbol}</span> <span className="text-muted-foreground">{c.code}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
