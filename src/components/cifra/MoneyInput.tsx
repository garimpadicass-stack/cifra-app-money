import { forwardRef } from "react";
import { Input } from "@/components/ui/input";
import { mascaraValor } from "@/lib/valor";

/** Text field for money: typing fills from the cents (9 → 0,09 → 0,90 → 9,00), always with the comma. */
export const MoneyInput = forwardRef<HTMLInputElement, React.ComponentProps<typeof Input>>(function MoneyInput({ onChange, placeholder, ...props }, ref) {
  return (
    <Input ref={ref} {...props} inputMode="numeric" autoComplete="off" placeholder={placeholder ?? "0,00"}
      onChange={(e) => { e.target.value = mascaraValor(e.target.value); onChange?.(e); }} />
  );
});
