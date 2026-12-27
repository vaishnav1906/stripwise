import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { numberProblem, type NumberKind } from "../lib/amount";
import { useT } from "../lib/i18n";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "type"> & {
  label: ReactNode;
  value: string;
  onChange: (text: string) => void;
  kind?: NumberKind;
  /** Added after the error, e.g. which saved amount is still in use */
  errorNote?: string;
};

/** A number box that says what is wrong with a number. Typing "0.5" passes through "0", so that waits until the box is
 *  left; a minus sign is wrong straight away. */
export function NumberField({ label, value, onChange, kind = "positive", errorNote, id, ...input }: Props) {
  const t = useT();
  const auto = useId();
  const inputId = id ?? auto;
  const [left, setLeft] = useState(value !== "");
  const problem = numberProblem(value, kind);
  const shown = problem && (left || Number(value) < 0) ? problem : null;
  return (
    <div className="field-wrap">
      <label className="field" htmlFor={inputId}>
        {label}
        <input
          {...input}
          id={inputId}
          type="number"
          value={value}
          onChange={(e) => {
            setLeft(false);
            onChange(e.target.value);
          }}
          onBlur={() => setLeft(true)}
          aria-invalid={shown ? true : undefined}
          aria-describedby={shown ? `${inputId}-err` : undefined}
        />
      </label>
      {shown && (
        <p id={`${inputId}-err`} className="small form-error field-error" role="alert" data-testid="number-error">
          {t(`num.${shown}`)}{errorNote ? ` ${errorNote}` : ""}
        </p>
      )}
    </div>
  );
}
