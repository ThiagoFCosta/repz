import type { SVGProps } from 'react';
import { ICON_PATHS } from './iconPaths';
import { REPZ_ICON_PATHS, type RepzIconName } from './repzIcons';
import './Icon.css';
import { cx } from './cx';

/** Nome de ícone: os 27 glifos do REPZ + a extensão Lucide (mesmo traço). */
export type IconName = RepzIconName | keyof typeof ICON_PATHS;

/** Ícone de linha do REPZ: grade 24px, traço 1.75, currentColor. */
export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  /** px; padrão 20 */
  size?: number;
  /** padrão 1.75 */
  strokeWidth?: number;
  /** Rótulo acessível (vira role="img"); omita em ícones decorativos */
  label?: string;
}

export function Icon({ name, size = 20, strokeWidth = 1.75, label, className, ...rest }: IconProps) {
  const repz = (REPZ_ICON_PATHS as Record<string, string>)[name];
  const common = {
    className: cx('rz-icon', className),
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': label ? undefined : true,
    role: label ? 'img' : undefined,
    'aria-label': label,
    ...rest,
  };
  if (repz) {
    return (
      <svg {...common}>
        <path d={repz} />
      </svg>
    );
  }
  const lucide = (ICON_PATHS as Record<string, string>)[name] ?? '';
  return <svg {...common} dangerouslySetInnerHTML={{ __html: lucide }} />;
}

/** Todos os nomes, REPZ primeiro. */
export const ICON_NAMES = [
  ...Object.keys(REPZ_ICON_PATHS),
  ...Object.keys(ICON_PATHS).filter((n) => !(n in REPZ_ICON_PATHS)),
] as IconName[];
export const REPZ_ICON_NAMES = Object.keys(REPZ_ICON_PATHS) as RepzIconName[];
