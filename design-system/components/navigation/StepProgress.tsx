import { cx } from '../core/cx';
import './StepProgress.css';

/** Indicador de etapas em traços para assistentes (criar treino, onboarding). `current` começa em 0. */
export interface StepProgressProps {
  total: number;
  current: number;
  className?: string;
}

export function StepProgress({ total, current, className }: StepProgressProps) {
  return (
    <div
      className={cx('rz-steps', className)}
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current + 1}
      aria-label={`Etapa ${current + 1} de ${total}`}
    >
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cx('rz-steps__dash', i === current && 'rz-steps__dash--on', i < current && 'rz-steps__dash--done')} />
      ))}
    </div>
  );
}
