import { useState, type ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import { cx } from './cx';
import './Chip.css';

/** Pílula selecionável para filtros e escolhas múltiplas (dias de treino, tags do pedido à IA). */
export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  selected?: boolean;
  defaultSelected?: boolean;
  onChange?: (selected: boolean) => void;
  /** false = chip de ação (sem aria-pressed, não alterna) */
  toggle?: boolean;
  /** md = control-sm (36px, toque estendido a 44px); lg = control-md (44px) */
  size?: 'md' | 'lg';
  icon?: IconName;
}

export function Chip({
  selected,
  defaultSelected = false,
  onChange,
  onClick,
  toggle = true,
  size = 'md',
  icon,
  className,
  children,
  type = 'button',
  ...rest
}: ChipProps) {
  const [interno, setInterno] = useState(defaultSelected);
  const atual = selected ?? interno;
  return (
    <button
      type={type}
      className={cx('rz-chip rz-focusable', size === 'lg' && 'rz-chip--lg', className)}
      aria-pressed={toggle ? atual : undefined}
      onClick={(e) => {
        if (toggle) {
          if (selected === undefined) setInterno(!atual);
          onChange?.(!atual);
        }
        onClick?.(e);
      }}
      {...rest}
    >
      {icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </button>
  );
}
