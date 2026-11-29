import { Link } from 'react-router';
import type { ReactNode } from 'react';
import { Badge, Card, cx, type BadgeTone } from '@ds';

// Adaptadores de domínio sobre a biblioteca (design-system/, D57). O antigo `Botao` saiu: use `Button` de '@ds'.
// `Cartao`, `Pilula` e `Etiqueta` ficam só como vocabulário das telas da v1: por baixo são `Card` e `Badge`.

/** Card da v1: `Card` do @ds + a classe `cartao` (espaçamento entre cards das telas antigas) e título h2. */
export function Cartao({
  children,
  className,
  titulo,
}: {
  children: ReactNode;
  className?: string;
  titulo?: string;
}) {
  return (
    <Card className={cx('cartao', className)}>
      {titulo && <h2 className="cartao-titulo">{titulo}</h2>}
      {children}
    </Card>
  );
}

const TOM_PILULA: Record<'neutro' | 'aviso' | 'ok', BadgeTone> = {
  neutro: 'neutral',
  aviso: 'warning',
  ok: 'success',
};

export function Pilula({
  children,
  tom = 'neutro',
}: {
  children: ReactNode;
  tom?: 'neutro' | 'aviso' | 'ok';
}) {
  return <Badge tone={TOM_PILULA[tom]}>{children}</Badge>;
}

// ss = bi-set (destaque flame suave), variante = contorno, novo = flame, historico = neutro
const TOM_ETIQUETA: Record<'ss' | 'variante' | 'novo' | 'historico', BadgeTone> = {
  ss: 'tint',
  variante: 'outline',
  novo: 'brand',
  historico: 'neutral',
};

export function Etiqueta({
  children,
  tipo,
}: {
  children: ReactNode;
  tipo: 'ss' | 'variante' | 'novo' | 'historico';
}) {
  return (
    <Badge tone={TOM_ETIQUETA[tipo]} size="sm">
      {children}
    </Badge>
  );
}

export type EstadoItem = 'ok' | 'aviso' | 'erro' | 'pendente';
const ICONES: Record<EstadoItem, string> = { ok: '✓', aviso: '!', erro: '✕', pendente: '…' };

export function ItemChecklist({ estado, children }: { estado: EstadoItem; children: ReactNode }) {
  return (
    <li className={`checklist-item checklist-${estado}`}>
      <span className="checklist-icone" aria-hidden="true">
        {ICONES[estado]}
      </span>
      <span>{children}</span>
    </li>
  );
}

export function Cabecalho({ titulo, voltar }: { titulo: string; voltar?: string }) {
  return (
    <header className="cabecalho">
      {voltar && (
        <Link className="cabecalho-voltar" to={voltar} aria-label="Voltar">
          ‹
        </Link>
      )}
      <h1>{titulo}</h1>
    </header>
  );
}
