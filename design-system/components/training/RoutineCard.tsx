import { Icon } from '../core/Icon';
import { IconButton } from '../core/IconButton';
import { cx } from '../core/cx';
import { TickMeter } from '../data/TickMeter';
import '../core/rzCard.css';
import './RoutineCard.css';

/** Card de rotina/dia de treino; `today` é o destaque laranja do topo de Treinos. */
export interface RoutineCardProps {
  title: string;
  meta?: string;
  /** Variante "Hoje": gradiente da marca, texto on-flame, medidor de progresso da semana */
  today?: boolean;
  /** 0–1 (só na variante today) */
  progress?: number;
  onOpen?: () => void;
  onEdit?: () => void;
  /** Rotina já feita nesta semana */
  done?: boolean;
  className?: string;
}

export function RoutineCard({ title, meta, today = false, progress = 0, onOpen, onEdit, done = false, className }: RoutineCardProps) {
  if (today) {
    return (
      <button type="button" className={cx('rz-card rz-routine rz-routine--today rz-focusable', className)} onClick={onOpen}>
        <div className="rz-routine__actions rz-routine__actions--today">
          <span className="rz-routine__eyebrow">
            Hoje <Icon name="sparkles" size={14} />
          </span>
          <Icon name="arrow-up-right" size={18} />
        </div>
        <div className="rz-routine__today-grid">
          <div>
            <h3 className="rz-routine__title">{title}</h3>
            {meta ? <div className="rz-routine__meta">{meta}</div> : null}
          </div>
          <TickMeter
            value={progress}
            total={18}
            startLabel={`${Math.round(progress * 100)}%`}
            endLabel="Concluído"
            label="Progresso da semana"
          />
        </div>
      </button>
    );
  }
  return (
    <div className={cx('rz-card rz-routine', done && 'rz-routine--done', className)}>
      <div className="rz-routine__actions">
        {done ? (
          <span className="rz-routine__done">
            <Icon name="check" size={14} /> Feito
          </span>
        ) : null}
        {onEdit ? <IconButton icon="sliders" size="sm" label={`Editar ${title}`} onClick={onEdit} /> : null}
        <IconButton icon="arrow-up-right" size="sm" label={`Abrir ${title}`} onClick={onOpen} />
      </div>
      <div>
        <h3 className="rz-routine__title">{title}</h3>
        {meta ? <div className="rz-routine__meta">{meta}</div> : null}
      </div>
    </div>
  );
}
