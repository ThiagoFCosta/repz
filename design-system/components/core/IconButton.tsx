import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import { cx } from './cx';
import './IconButton.css';

/** Botão só de ícone, circular. `label` é obrigatório (vira aria-label e title). */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName;
  label: string;
  /** md = control-md (44px); sm = control-sm (36px) com área de toque estendida a 44px */
  size?: 'md' | 'sm';
  /** padrão = surface-200; flame = envio/destaque; ghost = sem fundo */
  tone?: 'flame' | 'ghost';
  /** Ponto de notificação (flame). Adição do projeto. */
  dot?: boolean;
}

export function IconButton({ icon, label, size = 'md', tone, dot = false, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      className={cx('rz-iconbtn rz-focusable', size === 'sm' && 'rz-iconbtn--sm', tone && `rz-iconbtn--${tone}`, className)}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon name={icon} size={size === 'sm' ? 16 : 20} />
      {dot ? <span className="rz-iconbtn__dot" aria-hidden="true" /> : null}
    </button>
  );
}
