import type { CSSProperties } from 'react';
import { cx } from '../core/cx';
import './TickMeter.css';

/** Medidor em ticks verticais — a assinatura visual do REPZ (volume da semana, progresso da rotina). */
export interface TickMeterProps {
  /** 0–1 */
  value: number;
  /** Quantidade de ticks (padrão 30) */
  total?: number;
  startLabel?: string;
  endLabel?: string;
  /** aria-label do medidor */
  label?: string;
  /** Altura da barra em px (padrão 28) */
  height?: number;
  className?: string;
}

export function TickMeter({ value, total = 30, startLabel, endLabel, label = 'Progresso', height, className }: TickMeterProps) {
  const v = Math.max(0, Math.min(1, value || 0));
  const on = Math.round(total * v);
  const style: CSSProperties | undefined = height ? { height } : undefined;
  return (
    <div
      className={cx('rz-ticks', className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      aria-label={label}
    >
      <div className="rz-ticks__bar" style={style}>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cx('rz-ticks__tick', i < on && 'rz-ticks__tick--on')} />
        ))}
      </div>
      {startLabel || endLabel ? (
        <div className="rz-ticks__labels">
          <span>{startLabel}</span>
          <span>{endLabel}</span>
        </div>
      ) : null}
    </div>
  );
}
