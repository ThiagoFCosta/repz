import type { ReactNode } from 'react';
import { IconButton } from '../core/IconButton';
import { cx } from '../core/cx';
import { Delta } from './Delta';
import '../core/rzCard.css';
import './StatTile.css';

/** Card de métrica: rótulo, número grande (display-lg), unidade, delta e ação de abrir. */
export interface StatTileProps {
  label: string;
  value: ReactNode;
  /** Unidade no canto direito do rodapé */
  unit?: string;
  /** Unidade colada ao número ("82.6 kg") */
  inlineUnit?: string;
  delta?: ReactNode;
  deltaDirection?: 'up' | 'down';
  onOpen?: () => void;
  /** Carregando: troca o valor por um traço e marca aria-busy */
  loading?: boolean;
  className?: string;
}

export function StatTile({ label, value, unit, inlineUnit, delta, deltaDirection, onOpen, loading = false, className }: StatTileProps) {
  return (
    <div className={cx('rz-card rz-stat', className)} aria-busy={loading || undefined}>
      <div className="rz-stat__head">
        <span className="rz-stat__label">{label}</span>
        {onOpen ? <IconButton icon="arrow-up-right" size="sm" label={`Abrir ${label}`} onClick={onOpen} /> : null}
      </div>
      <div className="rz-stat__foot">
        <span className={cx('rz-stat__value', loading && 'rz-stat__value--loading')}>{loading ? '—' : value}</span>
        {inlineUnit ? <span className="rz-stat__unit">{inlineUnit}</span> : null}
        {delta !== undefined && !loading ? <Delta direction={deltaDirection ?? 'up'}>{delta}</Delta> : null}
        {unit ? <span className="rz-stat__unit rz-stat__unit--end">{unit}</span> : null}
      </div>
    </div>
  );
}
