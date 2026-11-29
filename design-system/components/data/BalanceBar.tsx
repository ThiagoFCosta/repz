import { cx } from '../core/cx';
import './BalanceBar.css';

export interface BalanceItem {
  label: string;
  /** Percentual */
  value: number;
}

/** Barra empilhada de equilíbrio entre grupos musculares (até 3 séries + resto). A 3ª série leva hachura. */
export interface BalanceBarProps {
  items: BalanceItem[];
  className?: string;
}

export function BalanceBar({ items, className }: BalanceBarProps) {
  const series = items.slice(0, 3);
  const soma = series.reduce((a, b) => a + b.value, 0) || 1;
  if (series.length === 0) {
    return (
      <div className={cx('rz-balance rz-balance--empty', className)}>
        <div className="rz-balance__bar" role="img" aria-label="Sem dados">
          <span className="rz-balance__seg rz-balance__seg--rest" style={{ flex: 1 }} />
        </div>
        <p className="rz-balance__empty">Sem dados no período</p>
      </div>
    );
  }
  return (
    <div className={cx('rz-balance', className)}>
      <div className="rz-balance__bar" role="img" aria-label={series.map((it) => `${it.label} ${it.value}%`).join(', ')}>
        {series.map((it, i) => (
          <span key={it.label} className={`rz-balance__seg rz-balance__seg--${i + 1}`} style={{ flex: it.value / soma }} />
        ))}
        <span className="rz-balance__seg rz-balance__seg--rest rz-balance__seg--tail" />
      </div>
      <div className="rz-balance__legend">
        {series.map((it, i) => (
          <div key={it.label} className="rz-balance__item">
            <div className="rz-balance__name">{it.label}</div>
            <div className="rz-balance__val">
              <span className={`rz-balance__key rz-balance__seg--${i + 1}`} />
              {it.value}%
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
