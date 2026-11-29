import { useState } from 'react';
import { Icon } from '../core/Icon';
import { cx } from '../core/cx';
import './NumberStepper.css';

/** Seletor de carga/reps com número gigante e vizinhos esmaecidos (estilo roda). Setas ↑/↓ ajustam. */
export interface NumberStepperProps {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  /** Unidade em CAIXA ALTA ("KG", "REPS") */
  unit?: string;
  /** aria-label */
  label?: string;
  disabled?: boolean;
  className?: string;
}

const fmt = (n: number) => String(Math.round(n * 100) / 100);

export function NumberStepper({ value, defaultValue = 0, onChange, step = 1, min, max, unit, label = 'Valor', disabled = false, className }: NumberStepperProps) {
  const [interno, setInterno] = useState(defaultValue);
  const v = value ?? interno;
  const bump = (d: number) => {
    if (disabled) return;
    let n = Math.round((v + d) * 100) / 100;
    if (min !== undefined && n < min) n = min;
    if (max !== undefined && n > max) n = max;
    if (value === undefined) setInterno(n);
    onChange?.(n);
  };
  const noMin = min !== undefined && v <= min;
  const noMax = max !== undefined && v >= max;
  return (
    <div
      className={cx('rz-stepper rz-focusable', disabled && 'rz-stepper--disabled', className)}
      role="spinbutton"
      aria-valuenow={v}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={unit ? `${fmt(v)} ${unit}` : undefined}
      aria-label={label}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
          e.preventDefault();
          bump(step);
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
          e.preventDefault();
          bump(-step);
        }
      }}
    >
      <button type="button" className="rz-stepper__btn rz-focusable" aria-label="Diminuir" tabIndex={-1} disabled={disabled || noMin} onClick={() => bump(-step)}>
        <Icon name="minus" size={22} />
      </button>
      <div className="rz-stepper__wheel" aria-hidden="true">
        <div className="rz-stepper__ghost rz-stepper__ghost--top">{noMax ? '' : fmt(v + step)}</div>
        <div className="rz-stepper__value">{fmt(v)}</div>
        <div className="rz-stepper__ghost">{noMin ? '' : fmt(v - step)}</div>
        {unit ? <div className="rz-stepper__unit">{unit}</div> : null}
      </div>
      <button type="button" className="rz-stepper__btn rz-focusable" aria-label="Aumentar" tabIndex={-1} disabled={disabled || noMax} onClick={() => bump(step)}>
        <Icon name="plus" size={22} />
      </button>
    </div>
  );
}
