import { useState } from 'react';
import { cx } from '../core/cx';
import './SegmentedControl.css';

export interface SegmentedOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** Seleção única entre 2–4 opções curtas (Semana · Mês · 6M · Ano). */
export interface SegmentedControlProps {
  options: SegmentedOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** aria-label do grupo */
  label?: string;
  className?: string;
}

export function SegmentedControl({ options, value, defaultValue, onChange, label, className }: SegmentedControlProps) {
  const [interno, setInterno] = useState(defaultValue ?? options[0]?.value);
  const atual = value ?? interno;
  return (
    <div className={cx('rz-seg', className)} role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          className="rz-seg__item rz-focusable"
          aria-selected={atual === o.value}
          disabled={o.disabled}
          onClick={() => {
            if (value === undefined) setInterno(o.value);
            onChange?.(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
