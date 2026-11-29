import { useState, type ReactNode } from 'react';
import { Icon, type IconName } from '../core/Icon';
import { IconButton } from '../core/IconButton';
import { Logo } from '../core/Logo';
import { cx } from '../core/cx';
import './SideNav.css';

export interface SideNavItem {
  id: string;
  label: string;
  icon: IconName;
  /** Contador/rótulo curto à direita (mono, flame) */
  badge?: string;
}

const PADRAO: SideNavItem[] = [
  { id: 'treinos', label: 'Treinos', icon: 'grid' },
  { id: 'progresso', label: 'Progresso', icon: 'progress' },
  { id: 'agenda', label: 'Agenda', icon: 'calendar' },
  { id: 'exercicios', label: 'Exercícios', icon: 'dumbbell' },
  { id: 'dieta', label: 'Dieta', icon: 'food' },
  { id: 'corpo', label: 'Corpo', icon: 'heart' },
];

/** Navegação lateral do web (≥ bp-desktop) com todos os destinos; no mobile, a mesma vive na gaveta do AppShell. */
export interface SideNavProps {
  items?: SideNavItem[];
  value?: string | null;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** Marca no topo; padrão o wordmark branco. null = sem marca */
  logo?: ReactNode;
  /** Rodapé fixo (ex.: "Novo treino") */
  footer?: ReactNode;
  /** Mostra o botão de fechar (gaveta mobile). Adição do projeto. */
  onClose?: () => void;
  label?: string;
  className?: string;
}

export function SideNav({ items = PADRAO, value, defaultValue, onChange, logo, footer, onClose, label = 'Navegação principal', className }: SideNavProps) {
  const [interno, setInterno] = useState(defaultValue ?? items[0]?.id);
  const atual = value !== undefined ? value : interno;
  return (
    <nav className={cx('rz-sidenav', className)} aria-label={label}>
      <div className="rz-sidenav__top">
        {logo === undefined ? <Logo className="rz-sidenav__logo" size={22} /> : logo}
        {onClose ? <IconButton icon="x" size="sm" tone="ghost" label="Fechar menu" onClick={onClose} /> : null}
      </div>
      <div className="rz-sidenav__list">
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            className="rz-sidenav__item rz-focusable"
            aria-current={atual === it.id ? 'page' : undefined}
            onClick={() => {
              if (value === undefined) setInterno(it.id);
              onChange?.(it.id);
            }}
          >
            <Icon name={it.icon} size={20} />
            {it.label}
            {it.badge ? <span className="rz-sidenav__badge">{it.badge}</span> : null}
          </button>
        ))}
      </div>
      {footer ? <div className="rz-sidenav__foot">{footer}</div> : null}
    </nav>
  );
}
