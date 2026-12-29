import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { listCurrencies } from "@/lib/currencies";

let currencies: ReturnType<typeof listCurrencies> | undefined;

export const CurrencySelect = (props: React.ComponentProps<typeof NativeSelect>) => {
  currencies ??= listCurrencies();
  return (
    <NativeSelect {...props}>
      <NativeSelectOptGroup label="Common">
        {currencies.common.map(({ code, label }) => (
          <NativeSelectOption key={code} value={code}>
            {label}
          </NativeSelectOption>
        ))}
      </NativeSelectOptGroup>
      <NativeSelectOptGroup label="All">
        {currencies.others.map(({ code, label }) => (
          <NativeSelectOption key={code} value={code}>
            {label}
          </NativeSelectOption>
        ))}
      </NativeSelectOptGroup>
    </NativeSelect>
  );
};
