import { Icon } from '../core/Icon';
import { IconButton } from '../core/IconButton';
import { cx } from '../core/cx';
import './ExerciseRow.css';

/** Linha de exercício numa rotina ou treino em andamento: miniatura, nome, séries × reps e ações. */
export interface ExerciseRowProps {
  name: string;
  meta?: string;
  /** URL da miniatura; sem ela, o ícone de halter */
  image?: string;
  /** Concluído: miniatura vira o gradiente com check */
  done?: boolean;
  /** Exercício em andamento (contorno border-strong) */
  active?: boolean;
  onAdjust?: () => void;
  onOpen?: () => void;
  className?: string;
}

export function ExerciseRow({ name, meta, image, done = false, active = false, onAdjust, onOpen, className }: ExerciseRowProps) {
  return (
    <div className={cx('rz-exrow', active && 'rz-exrow--active', className)}>
      <div className={cx('rz-exrow__thumb', done && 'rz-exrow__thumb--done')}>
        {done ? (
          <Icon name="check" size={22} label="Concluído" />
        ) : image ? (
          <img src={image} alt="" />
        ) : (
          <Icon name="dumbbell" size={22} />
        )}
      </div>
      <div className="rz-exrow__body">
        <div className="rz-exrow__name">{name}</div>
        {meta ? <div className="rz-exrow__meta">{meta}</div> : null}
      </div>
      <div className="rz-exrow__actions">
        {onAdjust ? <IconButton icon="sliders" size="sm" tone="ghost" label={`Ajustar ${name}`} onClick={onAdjust} /> : null}
        {onOpen ? <IconButton icon="chevron-right" size="sm" tone="ghost" label={`Abrir ${name}`} onClick={onOpen} /> : null}
      </div>
    </div>
  );
}
