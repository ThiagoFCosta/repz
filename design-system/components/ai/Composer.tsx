import { useState } from 'react';
import { Chip } from '../core/Chip';
import { IconButton } from '../core/IconButton';
import { cx } from '../core/cx';
import '../forms/TextField.css';
import './Composer.css';

/** Caixa de pedido para o agente de IA ("Gerar treino com IA"), com chips de contexto e envio. */
export interface ComposerProps {
  placeholder?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  /** Chips de contexto (já selecionados) */
  chips?: string[];
  rows?: number;
  /** aria-label do campo */
  label?: string;
  disabled?: boolean;
  /** Envio em andamento: desabilita o envio */
  busy?: boolean;
  className?: string;
}

export function Composer({
  placeholder = 'Descreva o treino que você quer',
  value,
  defaultValue = '',
  onChange,
  onSubmit,
  chips = [],
  rows = 2,
  label = 'Pedido para a IA',
  disabled = false,
  busy = false,
  className,
}: ComposerProps) {
  const [interno, setInterno] = useState(defaultValue);
  const atual = value ?? interno;
  const set = (v: string) => {
    if (value === undefined) setInterno(v);
    onChange?.(v);
  };
  const enviar = () => {
    if (!disabled && !busy) onSubmit?.(atual);
  };
  return (
    <form
      className={cx('rz-composer', disabled && 'rz-composer--disabled', className)}
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      <textarea
        className="rz-field__input"
        rows={rows}
        value={atual}
        placeholder={placeholder}
        aria-label={label}
        disabled={disabled}
        onChange={(e) => set(e.target.value)}
      />
      <div className="rz-composer__row">
        {chips.map((c) => (
          <Chip key={c} defaultSelected disabled={disabled}>
            {c}
          </Chip>
        ))}
        <IconButton
          icon="arrow-up"
          tone="flame"
          label="Enviar"
          className="rz-composer__send"
          type="submit"
          disabled={disabled || busy || !atual.trim()}
          aria-busy={busy || undefined}
        />
      </div>
    </form>
  );
}
