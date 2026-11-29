import { useState } from 'react';
import { Icon, type IconName } from '../core/Icon';
import { cx } from '../core/cx';
import './TabBar.css';

export interface TabBarItem {
  id: string;
  label: string;
  icon: IconName;
}

const PADRAO: TabBarItem[] = [
  { id: 'treinos', label: 'Treinos', icon: 'grid' },
  { id: 'progresso', label: 'Progresso', icon: 'progress' },
  { id: 'agenda', label: 'Agenda', icon: 'calendar' },
];

/** Navegação inferior flutuante do mobile (3–5 destinos). Abaixo de bp-desktop. */
export interface TabBarProps {
  items?: TabBarItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** aria-label do nav */
  label?: string;
  className?: string;
}

export function TabBar({ items = PADRAO, value, defaultValue, onChange, label = 'Navegação principal', className }: TabBarProps) {
  const [interno, setInterno] = useState(defaultValue ?? items[0]?.id);
  const atual = value !== undefined ? value : interno;
  return (
    <nav className={cx('rz-tabbar', className)} aria-label={label}>
      {items.map((it) => {
        const cur = atual === it.id;
        return (
          <button
            key={it.id}
            type="button"
            className="rz-tabbar__item rz-focusable"
            aria-current={cur ? 'page' : undefined}
            onClick={() => {
              if (value === undefined) setInterno(it.id);
              onChange?.(it.id);
            }}
          >
            <Icon name={it.icon} size={22} />
            <span className="rz-tabbar__text">{it.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
