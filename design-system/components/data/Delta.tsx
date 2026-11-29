import type { ReactNode } from 'react';
import { Icon } from '../core/Icon';
import { cx } from '../core/cx';
import './Delta.css';

/** Variação ao lado de um número: ponto flame (alta) ou surface-300 (queda) + texto em mono.
 *  Duas formas: `value` numérico (formata com sinal de menos verdadeiro) ou `direction` + `children` livres. */
export interface DeltaProps {
  value?: number;
  suffix?: string;
  precision?: number;
  locale?: string;
  direction?: 'up' | 'down';
  children?: ReactNode;
  className?: string;
}

export function Delta({ value, suffix = '', precision = 0, locale = 'pt-BR', direction, children, className }: DeltaProps) {
  const down = direction ? direction === 'down' : value !== undefined && value < 0;
  const texto =
    children ??
    (value === undefined
      ? null
      : (value >= 0 ? '+' : '−') +
        Math.abs(value).toLocaleString(locale, { minimumFractionDigits: precision, maximumFractionDigits: precision }) +
        suffix);
  return (
    <span className={cx('rz-delta', down && 'rz-delta--down', className)}>
      <span className="rz-delta__dot">
        <Icon name={down ? 'arrow-down' : 'chevrons-up'} size={11} strokeWidth={2.25} />
      </span>
      {texto !== null ? <span>{texto}</span> : null}
      <span className="rz-sr">{down ? 'queda' : 'alta'}</span>
    </span>
  );
}
