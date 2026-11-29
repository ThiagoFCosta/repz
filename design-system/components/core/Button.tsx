import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import { cx } from './cx';
import './Button.css';

export type ButtonVariant = 'primary' | 'outline' | 'secondary' | 'ghost' | 'danger';

/** Botão de ação em pílula, control-lg de altura. Um primary por tela. */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = gradiente da marca; outline = bg + glow-flame (ação principal em rodapé escuro ou sobre o card Hoje);
   *  secondary = surface-200; ghost = texto ink-muted; danger = texto danger sobre surface-200 */
  variant?: ButtonVariant;
  /** md = control-lg (56px); sm = control-md (44px) */
  size?: 'md' | 'sm';
  /** Largura total (rodapé mobile) */
  block?: boolean;
  iconStart?: IconName;
  iconEnd?: IconName;
  /** Mostra o indicador, marca aria-busy e bloqueia o clique */
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  iconStart,
  iconEnd,
  loading = false,
  disabled = false,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'rz-btn rz-focusable',
        `rz-btn--${variant}`,
        size === 'sm' && 'rz-btn--sm',
        block && 'rz-btn--block',
        loading && 'rz-btn--loading',
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <span className="rz-btn__spin" aria-hidden="true" />
      ) : iconStart ? (
        <Icon name={iconStart} size={18} />
      ) : null}
      {children}
      {iconEnd && !loading ? <Icon name={iconEnd} size={18} /> : null}
    </button>
  );
}
