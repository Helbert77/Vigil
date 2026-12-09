import React from 'react';
import { VigilMark } from './VigilMark';
import './auth.css';

/** Tela cheia das páginas de autenticação (tokens do app, claro/escuro). */
export const AuthPage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="vg-auth">{children}</div>
);

interface AuthCardProps {
  children: React.ReactNode;
  /** Painel de marca à direita (ex.: <AuthBrandPanel/>). Sem ele o cartão fica estreito. */
  aside?: React.ReactNode;
}

export const AuthCard: React.FC<AuthCardProps> = ({ children, aside }) => (
  <div className={`vg-card ${aside ? '' : 'vg-card-narrow'}`}>
    <div className="vg-card-main">
      <div className="vg-form-wrap">
        <VigilMark className="vg-logo vg-rise" />
        {children}
      </div>
    </div>
    {aside}
  </div>
);

export const AuthHeader: React.FC<{ title: string; subtitle?: string }> = ({ title, subtitle }) => (
  <div className="vg-header vg-rise" style={{ '--i': 1 } as React.CSSProperties}>
    <h1 className="vg-title">{title}</h1>
    {subtitle && <p className="vg-subtitle">{subtitle}</p>}
  </div>
);

export interface AuthFeature {
  icon: React.ReactNode;
  title: string;
  description: string;
}

interface AuthBrandPanelProps {
  tagline: string;
  features: AuthFeature[];
}

/** Painel de marca: sempre escuro, na mesma linguagem visual da splash. */
export const AuthBrandPanel: React.FC<AuthBrandPanelProps> = ({ tagline, features }) => (
  <aside className="vg-brand">
    <svg className="vg-wm" viewBox="0 0 1024 1024" aria-hidden="true">
      <circle cx="512" cy="512" r="486" fill="none" stroke="#fff" strokeWidth="24" />
      <g className="vg-wm-spin">
        <circle cx="512" cy="512" r="420" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="2 22" />
      </g>
    </svg>
    <span className="vg-pulse" />
    <span className="vg-pulse" />
    <span className="vg-pulse" />
    <h2 className="vg-tagline vg-rise" style={{ '--i': 2 } as React.CSSProperties}>{tagline}</h2>
    <div className="vg-features">
      {features.map((f, i) => (
        <div key={f.title} className="vg-feature vg-rise" style={{ '--i': i + 4 } as React.CSSProperties}>
          <i />
          <div className="vg-feature-ic">{f.icon}</div>
          <h3>{f.title}</h3>
          <p>{f.description}</p>
        </div>
      ))}
    </div>
  </aside>
);
