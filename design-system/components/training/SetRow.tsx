import { useState } from 'react';
import { Icon } from '../core/Icon';
import { cx } from '../core/cx';
import './SetRow.css';

/** Uma série no treino em andamento: número, carga, reps e check ("Série concluída"). */
export interface SetRowProps {
  index: number;
  weight: number | string;
  reps: number | string;
  done?: boolean;
  defaultDone?: boolean;
  onDoneChange?: (done: boolean) => void;
  /** Série atual (contorno border-strong) */
  active?: boolean;
  /** Campo em edição (contorno flame) */
  editing?: 'weight' | 'reps' | null;
  onEdit?: (field: 'weight' | 'reps') => void;
  /** Bloqueia a edição e o check (ex.: treino encerrado) */
  disabled?: boolean;
  className?: string;
}

export function SetRow({ index, weight, reps, done, defaultDone = false, onDoneChange, active = false, editing = null, onEdit, disabled = false, className }: SetRowProps) {
  const [interno, setInterno] = useState(defaultDone);
  const feito = done ?? interno;
  return (
    <div
      className={cx('rz-set', feito && 'rz-set--done', active && 'rz-set--active', disabled && 'rz-set--disabled', className)}
      role="group"
      aria-label={`Série ${index}`}
    >
      <span className="rz-set__num" aria-hidden="true">
        {index}
      </span>
      <button
        type="button"
        className="rz-set__field rz-focusable"
        aria-pressed={editing === 'weight'}
        aria-label={`Carga ${weight} quilos`}
        disabled={disabled}
        onClick={() => onEdit?.('weight')}
      >
        <span className="rz-set__value">{weight}</span>
        <span className="rz-set__unit">KG</span>
      </button>
      <button
        type="button"
        className="rz-set__field rz-focusable"
        aria-pressed={editing === 'reps'}
        aria-label={`${reps} repetições`}
        disabled={disabled}
        onClick={() => onEdit?.('reps')}
      >
        <span className="rz-set__value">{reps}</span>
        <span className="rz-set__unit">REPS</span>
      </button>
      <button
        type="button"
        className="rz-set__check rz-focusable"
        aria-pressed={feito}
        aria-label={feito ? 'Série concluída' : 'Concluir série'}
        disabled={disabled}
        onClick={() => {
          if (done === undefined) setInterno(!feito);
          onDoneChange?.(!feito);
        }}
      >
        <Icon name="check" size={20} />
      </button>
    </div>
  );
}
