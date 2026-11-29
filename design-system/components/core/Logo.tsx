import type { HTMLAttributes } from 'react';
import wordmarkWhite from '../../assets/logos/repz-wordmark-white.svg';
import wordmarkBlack from '../../assets/logos/repz-wordmark-black.svg';
import wordmarkFlame from '../../assets/logos/repz-wordmark-flame.svg';
import monogramWhite from '../../assets/logos/repz-monogram-z-white.svg';
import monogramFlame from '../../assets/logos/repz-monogram-z-flame.svg';
import { cx } from './cx';
import './Logo.css';

const FILES = {
  wordmark: { white: wordmarkWhite, black: wordmarkBlack, flame: wordmarkFlame },
  monogram: { white: monogramWhite, black: monogramWhite, flame: monogramFlame },
} as const;

/** Marca REPZ a partir dos arquivos de assets/logos (nunca redesenhe). */
export interface LogoProps extends HTMLAttributes<HTMLSpanElement> {
  /** wordmark = "REPZ" (824×200); monogram = o "Z" (200×200) */
  variant?: 'wordmark' | 'monogram';
  /** white em bg/surfaces (padrão); black sobre laranja ou claro; flame só sobre bg, em tamanho grande */
  tone?: 'white' | 'black' | 'flame';
  /** Altura em px. Wordmark: mínimo 16 (≈ 64px de largura, o mínimo do mobile). Padrão 22 */
  size?: number;
}

export function Logo({ variant = 'wordmark', tone = 'white', size = 22, className, ...rest }: LogoProps) {
  const altura = variant === 'wordmark' ? Math.max(16, size) : size;
  const largura = variant === 'wordmark' ? Math.round((altura * 824) / 200) : altura;
  return (
    <span role="img" aria-label="REPZ" className={cx('pr-logo', className)} {...rest}>
      <img src={FILES[variant][tone]} alt="" width={largura} height={altura} />
    </span>
  );
}
