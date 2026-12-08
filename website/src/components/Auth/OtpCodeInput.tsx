import { useRef } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
};

export default function OtpCodeInput({
  value,
  onChange,
  label,
  disabled = false,
}: Props) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = value.padEnd(6, " ").slice(0, 6);

  const updateDigit = (index: number, rawValue: string) => {
    const entered = rawValue.replace(/\D/g, "");
    if (entered.length > 1) {
      const next = entered.slice(0, 6);
      onChange(next);
      refs.current[Math.min(next.length, 5)]?.focus();
      return;
    }
    const next = digits.split("");
    next[index] = entered || " ";
    onChange(next.join("").trimEnd());
    if (entered && index < 5) refs.current[index + 1]?.focus();
  };

  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-100">
        {label}
      </label>
      <div className="flex justify-center gap-2" role="group" aria-label={label}>
        {Array.from({ length: 6 }, (_, index) => (
          <input
            key={index}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            aria-label={`Digit ${index + 1} of 6`}
            autoFocus={index === 0}
            disabled={disabled}
            value={digits[index].trim()}
            onChange={(event) => updateDigit(index, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !digits[index].trim() && index > 0) {
                refs.current[index - 1]?.focus();
              }
              if (event.key === "ArrowLeft" && index > 0) {
                refs.current[index - 1]?.focus();
              }
              if (event.key === "ArrowRight" && index < 5) {
                refs.current[index + 1]?.focus();
              }
            }}
            onPaste={(event) => {
              const pasted = event.clipboardData
                .getData("text")
                .replace(/\D/g, "")
                .slice(0, 6);
              if (pasted) {
                event.preventDefault();
                onChange(pasted);
                refs.current[Math.min(pasted.length, 5)]?.focus();
              }
            }}
            maxLength={6}
            className="h-12 w-11 rounded-xl border border-slate-200 bg-white text-center text-lg font-bold text-slate-800 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        ))}
      </div>
    </div>
  );
}
