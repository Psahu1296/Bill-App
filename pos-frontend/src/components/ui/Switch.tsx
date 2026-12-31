import { Switch as RxSwitch } from "radix-ui";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Read out by screen readers, e.g. "Paneer available". */
  label: string;
}

/** An on/off setting that saves as soon as it is flipped. */
export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <RxSwitch.Root checked={checked} onCheckedChange={onChange} aria-label={label} className="group inline-flex h-9 w-11 shrink-0 items-center">
      <span className="flex h-6 w-11 items-center rounded-full border border-dhaba-border bg-dhaba-surface-hover px-0.5 transition-colors group-data-[state=checked]:border-dhaba-accent group-data-[state=checked]:bg-dhaba-accent">
        <RxSwitch.Thumb className="block h-4 w-4 rounded-full bg-dhaba-text transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-dhaba-bg" />
      </span>
    </RxSwitch.Root>
  );
}
