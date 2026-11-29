import { useId, useState, type InputHTMLAttributes } from 'react';
import { Icon, type IconName } from '../core/Icon';
import { IconButton } from '../core/IconButton';
import { cx } from '../core/cx';
import './TextField.css';

/** Campo de texto de uma linha com rótulo, dica e erro. */
export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'defaultValue'> {
  label?: string;
  hint?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Botão "Limpar" quando há texto */
  clearable?: boolean;
  /** Mensagem de erro (borda danger + aria-invalid + role=alert) */
  error?: string;
  icon?: IconName;
  /** Classe do input interno */
  inputClassName?: string;
}

export function TextField({
  label,
  hint,
  value,
  defaultValue = '',
  onChange,
  clearable = false,
  error,
  icon,
  id,
  type = 'text',
  className,
  inputClassName,
  disabled,
  ...rest
}: TextFieldProps) {
  const auto = useId();
  const campo = id ?? `rz-field-${auto}`;
  const [interno, setInterno] = useState(defaultValue);
  const atual = value ?? interno;
  const set = (v: string) => {
    if (value === undefined) setInterno(v);
    onChange?.(v);
  };
  const descrito = error ? `${campo}-err` : hint ? `${campo}-hint` : undefined;
  return (
    <div className={cx('rz-field', disabled && 'rz-field--disabled', className)}>
      {label ? (
        <label className="rz-field__label" htmlFor={campo}>
          {label}
        </label>
      ) : null}
      {hint ? (
        <div className="rz-field__hint" id={`${campo}-hint`}>
          {hint}
        </div>
      ) : null}
      <div className={cx('rz-field__box', error && 'rz-field__box--error')}>
        {icon ? <Icon name={icon} size={18} className="rz-field__lead" /> : null}
        <input
          id={campo}
          className={cx('rz-field__input', inputClassName)}
          value={atual}
          type={type}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={descrito}
          onChange={(e) => set(e.target.value)}
          {...rest}
        />
        {clearable && atual && !disabled ? (
          <IconButton icon="x" size="sm" tone="ghost" label="Limpar" onClick={() => set('')} />
        ) : null}
      </div>
      {error ? (
        <div className="rz-field__error" id={`${campo}-err`} role="alert">
          <Icon name="alert" size={14} />
          {error}
        </div>
      ) : null}
    </div>
  );
}
