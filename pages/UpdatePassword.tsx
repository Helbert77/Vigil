import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { AuthPage, AuthCard, AuthHeader } from '@/components/auth/AuthLayout';
import { AuthInput, AuthButton, AuthMessage, AuthAlert } from '@/components/auth/AuthForm';
import { useToast } from '@/hooks/useToast';
import { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { useTranslation } from 'react-i18next';

interface PasswordStrength {
  score: number;
  label: string;
  color: string;
  requirements: {
    length: boolean;
    uppercase: boolean;
    lowercase: boolean;
    number: boolean;
    special: boolean;
  };
}

// Atraso de entrada escalonada (CSS var --i usada por .vg-rise)
const rise = (i: number) => ({ '--i': i } as React.CSSProperties);

const UpdatePassword: React.FC = () => {
  const { t } = useTranslation(['password', 'common']);
  const { addToast } = useToast();
  
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Fluxo novo: o e-mail traz /?token_hash=...&type=recovery. O token só é
  // consumido (verifyOtp) quando o usuário clica em "Continuar", assim scanners
  // de e-mail que pré-abrem links não o invalidam.
  const [pendingTokenHash, setPendingTokenHash] = useState<string | null>(() => {
    const query = new URLSearchParams(window.location.search);
    return query.get('type') === 'recovery' ? query.get('token_hash') : null;
  });
  const [verifying, setVerifying] = useState(false);

  const handleVerifyToken = async () => {
    if (!pendingTokenHash) return;
    setVerifying(true);
    setErrors([]);

    const { error } = await supabase.auth.verifyOtp({
      token_hash: pendingTokenHash,
      type: 'recovery',
    });

    if (error) {
      setErrors([t('password:verify.invalid')]);
      addToast(t('password:toasts.linkExpired'), 'error');
      setTimeout(() => {
        window.location.href = '/';
      }, 4000);
    } else {
      setPendingTokenHash(null);
      // Remove o token da URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    setVerifying(false);
  };

  // Inicialização do componente
  useEffect(() => {
    // Marcar que estamos em fluxo de recuperação de senha
    (window as any).__isPasswordRecoveryFlow = true;
    
    // Verificar se há erro de auth capturado
    const authError = (window as any).__supabaseAuthError;
    if (authError) {
      // Mostrar mensagem de erro apropriada
      if (authError.errorCode === 'otp_expired') {
        setErrors([t('password:errors.recoveryLinkExpired')]);
        addToast(t('password:toasts.linkExpired'), 'error');
      } else {
        setErrors([authError.errorDescription || t('password:errors.recoveryLinkError')]);
        addToast(t('password:toasts.linkError'), 'error');
      }
      
      // Limpar o erro
      delete (window as any).__supabaseAuthError;
      
      // Redirecionar para login após 3 segundos
      setTimeout(() => {
        window.location.href = '/';
      }, 3000);
    }
  }, [addToast]);

  // Função para calcular a força da senha
  const calculatePasswordStrength = (password: string): PasswordStrength => {
    const requirements = {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
    };

    const score = Object.values(requirements).filter(Boolean).length;
    
    let label = '';
    let color = '';
    
    switch (score) {
      case 0:
      case 1:
        label = t('password:strength.veryWeak');
        color = 'bg-red-500';
        break;
      case 2:
        label = t('password:strength.weak');
        color = 'bg-orange-500';
        break;
      case 3:
        label = t('password:strength.medium');
        color = 'bg-yellow-500';
        break;
      case 4:
        label = t('password:strength.strong');
        color = 'bg-blue-500';
        break;
      case 5:
        label = t('password:strength.veryStrong');
        color = 'bg-green-500';
        break;
      default:
        label = t('password:strength.veryWeak');
        color = 'bg-red-500';
    }

    return { score, label, color, requirements };
  };

  const passwordStrength = calculatePasswordStrength(password);

  // Validação completa da senha
  const validatePassword = (): string[] => {
    const errors: string[] = [];

    if (!password) {
      errors.push(t('password:errors.newPasswordRequired'));
    } else {
      if (password.length < 8) {
        errors.push(t('password:errors.minLength'));
      }
      if (password.length > 128) {
        errors.push(t('password:errors.maxLength'));
      }
      if (!/[A-Z]/.test(password)) {
        errors.push(t('password:errors.uppercaseRequired'));
      }
      if (!/[a-z]/.test(password)) {
        errors.push(t('password:errors.lowercaseRequired'));
      }
      if (!/[0-9]/.test(password)) {
        errors.push(t('password:errors.numberRequired'));
      }
      if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
        errors.push(t('password:errors.specialRequired'));
      }
    }

    if (!confirmPassword) {
      errors.push(t('password:errors.confirmRequired'));
    } else if (password !== confirmPassword) {
      errors.push(t('password:errors.passwordsDontMatch'));
    }

    return errors;
  };

  useEffect(() => {
    console.log('👂 [UPDATE_PASSWORD] Registrando listener de mudança de auth');
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      console.log('🔔 [UPDATE_PASSWORD] Auth state changed!');
      console.log('📢 [UPDATE_PASSWORD] Evento:', event);
      console.log('👤 [UPDATE_PASSWORD] Sessão:', session ? 'EXISTE' : 'NULL');
      
      if (event === 'USER_UPDATED') {
        console.log('✅ [UPDATE_PASSWORD] USER_UPDATED detectado!');
        
        if (session) {
          console.log('✅ [UPDATE_PASSWORD] Sessão válida após update');
          console.log('👤 [UPDATE_PASSWORD] User:', session.user?.email);
          
          addToast(t('password:success.updated'), 'success');
          setSuccess(true);
          
          console.log('⏰ [UPDATE_PASSWORD] Aguardando 2s para redirecionar...');
          
          // Fazer logout e redirecionar para login
          setTimeout(async () => {
            console.log('🔄 [UPDATE_PASSWORD] Fazendo logout e redirecionando para Login...');
            
            // Limpar flag de recovery
            delete (window as any).__isPasswordRecoveryFlow;
            console.log('🧹 [UPDATE_PASSWORD] Flag de recovery removida');
            
            // Logout GLOBAL para revogar a sessão de recuperação (com scope 'local'
            // o refresh token continuava válido no servidor); cai para local se a
            // chamada de rede falhar.
            try {
              await supabase.auth.signOut();
            } catch {
              await supabase.auth.signOut({ scope: 'local' });
            }
            
            // Limpar o hash de recovery da URL
            window.history.replaceState({}, document.title, window.location.pathname);
            
            // Redirecionar para página de login
            window.location.href = '/';
            
            console.log('✅ [UPDATE_PASSWORD] Redirecionamento concluído');
          }, 2000);
        } else {
          console.warn('⚠️ [UPDATE_PASSWORD] USER_UPDATED mas sessão é NULL!');
        }
      }
    });

    return () => {
      console.log('🔇 [UPDATE_PASSWORD] Removendo listener de auth');
      subscription.unsubscribe();
    };
  }, [addToast]);

  const handleUpdatePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    setLoading(true);
    setErrors([]);

    const validationErrors = validatePassword();
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      setLoading(false);
      return;
    }
    
    // Verificar sessão antes de tentar atualizar
    const { data: { session: currentSession } } = await supabase.auth.getSession();
    
    if (!currentSession) {
      setErrors([t('password:errors.sessionExpired')]);
      addToast(t('password:toasts.sessionExpired'), 'error');
      setLoading(false);
      return;
    }

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setErrors([error.message]);
        addToast(t('password:errors.updateError') + ' ' + error.message, 'error');
      }
    } catch (error: any) {
      setErrors([t('password:errors.unexpectedError')]);
      addToast(t('password:errors.unexpectedError'), 'error');
    }
    
    setLoading(false);
  };

  // Etapa de confirmação do link (token_hash) antes de mostrar o formulário
  if (pendingTokenHash) {
    return (
      <AuthPage>
        <AuthCard>
          <AuthHeader title={t('password:verify.title')} subtitle={t('password:verify.description')} />
          <div className="vg-form vg-rise" style={rise(2)}>
            {errors.length > 0 && <AuthMessage tone="error">{errors[0]}</AuthMessage>}
            <AuthButton type="button" onClick={handleVerifyToken} loading={verifying}>
              {verifying ? t('password:verify.verifying') : t('password:verify.button')}
            </AuthButton>
          </div>
        </AuthCard>
      </AuthPage>
    );
  }

  const requirementItems = [
    { key: 'length', label: t('password:minChars') },
    { key: 'uppercase', label: t('password:uppercase') },
    { key: 'lowercase', label: t('password:lowercase') },
    { key: 'number', label: t('password:number') },
    { key: 'special', label: t('password:special') },
  ] as const;

  const strengthTone =
    passwordStrength.score >= 4 ? 'var(--vg-success)' : passwordStrength.score >= 3 ? '#eab308' : 'var(--vg-error)';

  return (
    <AuthPage>
      <AuthCard>
        <AuthHeader title={t('password:title')} subtitle={t('password:subtitle')} />

        <div className="vg-form vg-rise" style={rise(2)}>
          {/* Mensagens de erro */}
          {errors.length > 0 && (
            <AuthAlert
              tone="error"
              title={errors.length === 1 ? t('password:errors.single') : `${errors.length} ${t('password:errors.multiple')}`}
            >
              <ul>
                {errors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </AuthAlert>
          )}

          {/* Mensagem de sucesso */}
          {success && <AuthAlert tone="success">{t('password:success.redirecting')}</AuthAlert>}

          <form onSubmit={handleUpdatePassword} className="vg-form">
            {/* Campo Nova Senha */}
            <div>
              <AuthInput
                id="password"
                reveal
                required
                autoComplete="new-password"
                label={t('password:newPassword')}
                placeholder={t('password:newPasswordPlaceholder')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              {/* Indicador de força da senha */}
              {password && (
                <div style={{ marginTop: 10 }}>
                  <div className="vg-between" style={{ marginBottom: 6 }}>
                    <span className="vg-hint">{t('password:passwordStrength')}</span>
                    <span className="vg-hint" style={{ color: strengthTone, fontWeight: 600 }}>{passwordStrength.label}</span>
                  </div>
                  <div className="vg-strength">
                    <div
                      className={`vg-strength-fill ${passwordStrength.color}`}
                      style={{ width: `${(passwordStrength.score / 5) * 100}%` }}
                    />
                  </div>
                  <div className="vg-hint" style={{ marginTop: 10 }}>
                    <p style={{ marginBottom: 4 }}>{t('password:requirements')}</p>
                    <ul className="vg-reqs">
                      {requirementItems.map(({ key, label }) => (
                        <li key={key} className={passwordStrength.requirements[key] ? 'ok' : ''}>
                          <span aria-hidden="true">{passwordStrength.requirements[key] ? '✓' : '○'}</span>
                          {label}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Campo Confirmar Senha */}
            <div>
              <AuthInput
                id="confirmPassword"
                reveal
                required
                autoComplete="new-password"
                label={t('password:confirmPassword')}
                placeholder={t('password:confirmPasswordPlaceholder')}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              {confirmPassword && password !== confirmPassword && (
                <p className="vg-hint" style={{ marginTop: 6, color: 'var(--vg-error)' }}>{t('password:passwordsDontMatch')}</p>
              )}
              {confirmPassword && password === confirmPassword && password && (
                <p className="vg-hint" style={{ marginTop: 6, color: 'var(--vg-success)' }}>{t('password:passwordsMatch')}</p>
              )}
            </div>

            <AuthButton loading={loading} disabled={passwordStrength.score < 4}>
              {loading ? t('password:updating') : t('password:updateButton')}
            </AuthButton>
          </form>

          <p className="vg-hint" style={{ textAlign: 'center' }}>{t('password:redirectMessage')}</p>
        </div>
      </AuthCard>
    </AuthPage>
  );
};

export default UpdatePassword;
