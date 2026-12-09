import React, { useState } from 'react';
import { EyeIcon } from '@/components/icons/EyeIcon';
import { EyeOffIcon } from '@/components/icons/EyeOffIcon';
import './auth.css';

interface AuthInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  /** Para campos de senha: mostra o botão de revelar/ocultar. */
  reveal?: boolean;
  revealLabel?: string;
}

/** Campo com label, foco ciano e (opcional) botão de revelar senha. */
export const AuthInput: React.FC<AuthInputProps> = ({ id, label, reveal = false, revealLabel, className = '', type = 'text', ...props }) => {
  const [visible, setVisible] = useState(false);
  const input = (
    <input
      id={id}
      name={props.name ?? id}
      type={reveal ? (visible ? 'text' : 'password') : type}
      className={`vg-input ${reveal ? 'vg-input-reveal' : ''} ${className}`}
      {...props}
    />
  );

  return (
    <div>
      <label htmlFor={id} className="vg-label">{label}</label>
      {reveal ? (
        <div className="vg-inw">
          {input}
          <button
            type="button"
            className="vg-eye"
            onClick={() => setVisible((v) => !v)}
            aria-label={revealLabel ?? label}
            aria-pressed={visible}
          >
            {visible ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      ) : (
        input
      )}
    </div>
  );
};

interface AuthCheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string;
  label: string;
}

export const AuthCheckbox: React.FC<AuthCheckboxProps> = ({ id, label, ...props }) => (
  <label htmlFor={id} className="vg-check">
    <input id={id} name={props.name ?? id} type="checkbox" {...props} />
    {label}
  </label>
);

interface AuthButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
}

/** CTA primário (bg-primary em pílula, igual ao restante do app). */
export const AuthButton: React.FC<AuthButtonProps> = ({ loading = false, disabled, children, type = 'submit', ...props }) => (
  <button type={type} className="vg-btn" disabled={disabled || loading} {...props}>
    {loading && (
      <svg className="vg-spinner" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity=".25" />
        <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
    )}
    {children}
  </button>
);

/** Botão com aparência de link (ações secundárias). */
export const AuthLink: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { strong?: boolean }> = ({ strong = false, className = '', ...props }) => (
  <button type="button" className={`vg-link ${strong ? 'vg-link-strong' : ''} ${className}`} {...props} />
);

export const AuthMessage: React.FC<{ tone: 'error' | 'success'; children: React.ReactNode }> = ({ tone, children }) => (
  <p role={tone === 'error' ? 'alert' : 'status'} className={`vg-msg vg-msg-${tone}`}>{children}</p>
);

/** Caixa de alerta (lista de erros, mensagem de sucesso). */
export const AuthAlert: React.FC<{ tone: 'error' | 'success'; title?: string; children?: React.ReactNode }> = ({ tone, title, children }) => (
  <div role={tone === 'error' ? 'alert' : 'status'} className={`vg-alert vg-alert-${tone}`}>
    {title && <strong>{title}</strong>}
    {children}
  </div>
);
