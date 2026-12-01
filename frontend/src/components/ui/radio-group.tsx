import type { SelectOption } from "@/types/common";

export interface RadioGroupProps {
  name: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function RadioGroup({
  name,
  options,
  value,
  onChange,
  className = "flex flex-wrap gap-4",
}: RadioGroupProps) {
  return (
    <div role="radiogroup" className={className}>
      {options.map((opt) => (
        <label
          key={opt.value}
          className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700"
        >
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={value === opt.value}
            onChange={(e) => onChange(e.target.value)}
            className="h-4 w-4 border-slate-300 text-[#0f2942] focus:ring-[#0f2942]"
          />
          <span>{opt.label}</span>
        </label>
      ))}
    </div>
  );
}
