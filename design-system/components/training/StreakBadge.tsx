import monogram from '../../assets/logos/repz-monogram-z-white.svg';
import { cx } from '../core/cx';
import './StreakBadge.css';

/** Cápsula de sequência ("16 dias") com brilho — o momento de conquista. Um glow-hero por tela. */
export interface StreakBadgeProps {
  days: number;
  /** padrão "dias" */
  label?: string;
  size?: 'md' | 'sm';
  /** Marca no topo; padrão o monograma Z (assets/logos). null = sem marca */
  markSrc?: string | null;
  className?: string;
}

export function StreakBadge({ days, label = 'dias', size = 'md', markSrc = monogram, className }: StreakBadgeProps) {
  return (
    <div className={cx('rz-streak', size === 'sm' && 'rz-streak--sm', className)} role="img" aria-label={`${days} ${label} seguidos`}>
      {markSrc ? <img className="rz-streak__mark" src={markSrc} alt="" /> : <span className="rz-streak__mark" />}
      <span className="rz-streak__num">{days}</span>
      <span className="rz-streak__label">{label}</span>
    </div>
  );
}
