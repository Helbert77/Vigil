import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/useToast';
import { Icon } from '@/components/icons/Icon';
import { useTranslation } from 'react-i18next';
import { AuthPage, AuthCard, AuthHeader, AuthBrandPanel, type AuthFeature } from '@/components/auth/AuthLayout';
import { AuthInput, AuthCheckbox, AuthButton, AuthLink, AuthMessage } from '@/components/auth/AuthForm';

// Atraso de entrada escalonada (CSS var --i usada por .vg-rise)
const rise = (i: number) => ({ '--i': i } as React.CSSProperties);

const Login: React.FC = () => {
  const { addToast } = useToast();
  const { t } = useTranslation(['auth', 'common', 'errors']);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [keepLoggedIn, setKeepLoggedIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');

  // Quando o login falha por e-mail não confirmado, oferecemos reenviar o e-mail
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [resending, setResending] = useState(false);

  // Traduz/normaliza erros do Supabase Auth (antes eram exibidos crus, em inglês)
  const mapAuthError = (err: { message?: string; code?: string; status?: number }): string => {
    const code = err.code || '';
    const msg = (err.message || '').toLowerCase();
    if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
      return t('auth:emailNotConfirmed');
    }
    if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
      return t('auth:invalidCredentials');
    }
    if (err.status === 429 || code.includes('rate_limit') || msg.includes('rate limit')) {
      return t('auth:rateLimited');
    }
    return err.message || t('errors:generic', { defaultValue: 'Erro inesperado.' });
  };

  const isEmailNotConfirmed = (err: { message?: string; code?: string }): boolean =>
    err.code === 'email_not_confirmed' || (err.message || '').toLowerCase().includes('email not confirmed');

  // Links de confirmação/recuperação expirados ou já usados voltam para o app
  // com `#error=...&error_code=otp_expired`. O client.ts guarda esse erro em
  // window.__supabaseAuthError; antes ninguém o exibia fora da tela de troca de senha.
  useEffect(() => {
    const authError = (window as any).__supabaseAuthError;
    if (!authError) return;
    delete (window as any).__supabaseAuthError;

    const description: string = authError.errorDescription || '';
    const expired = authError.errorCode === 'otp_expired' || /expired|invalid/i.test(description);
    const message = expired ? t('auth:linkExpired') : (description || t('auth:linkInvalid'));
    setError(message);
    addToast(message, 'error');
    // Limpa o hash com o erro da URL
    window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleResendConfirmation = async () => {
    if (!email.trim()) return;
    setResending(true);
    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    if (resendError) {
      const message = mapAuthError(resendError) || t('auth:errorResendingConfirmation');
      setError(message);
      addToast(message, 'error');
    } else {
      setError(null);
      setNeedsConfirmation(false);
      addToast(t('auth:confirmationResent'), 'success');
    }
    setResending(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNeedsConfirmation(false);

    // Define a preferência de sessão ANTES do login. O SessionContext lê essas
    // chaves assim que o evento SIGNED_IN dispara; gravá-las depois deixava uma
    // janela em que um `sessionExpiry` antigo (expirado) deslogava o usuário
    // recém-autenticado.
    if (keepLoggedIn) {
      localStorage.setItem('keepLoggedIn', 'true');
      localStorage.setItem('sessionExpiry', 'never');
    } else {
      // Logout por inatividade (30 min) é tratado pelo SessionContext
      localStorage.setItem('keepLoggedIn', 'false');
      localStorage.setItem('sessionExpiry', (Date.now() + 30 * 60 * 1000).toString());
    }

    // signInWithPassword já persiste a sessão e dispara SIGNED_IN; o setSession
    // extra que existia aqui gerava um segundo SIGNED_IN (perfil e gamificação 2x).
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      const message = mapAuthError(signInError);
      setError(message);
      setNeedsConfirmation(isEmailNotConfirmed(signInError));
      addToast(message, 'error');
    }
    setLoading(false);
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResetMessage(null);
    
    const redirectUrl = `${window.location.origin}/`;
    const targetEmail = resetEmail.trim();

    try {
      // E-mail personalizado via edge function (Resend). O nome do usuário agora
      // é obtido no servidor; a consulta anônima a `profiles` por e-mail foi
      // removida (inútil com RLS e vazava existência de conta).
      const { data: edgeData, error: edgeError } = await supabase.functions.invoke('send-password-reset-email', {
        body: {
          email: targetEmail,
          redirectTo: redirectUrl,
        },
      });

      if (edgeError || edgeData?.success === false) {
        // Falha real da function (ex.: Resend fora do ar/sem chave). Usa o envio
        // padrão do Supabase como contingência. Usuário inexistente NÃO cai aqui:
        // a function responde 200 genérico nesse caso.
        console.warn('Edge function falhou, usando método padrão:', edgeError || edgeData);

        const { error: resetError } = await supabase.auth.resetPasswordForEmail(targetEmail, {
          redirectTo: redirectUrl,
        });

        if (resetError) {
          throw resetError;
        }
      }

      // Sucesso!
      setResetMessage(t('auth:resetLinkSentMessage'));
      addToast(t('auth:resetLinkSent'), 'success');
      setIsResettingPassword(false);
    } catch (error: any) {
      const message = error?.message ? mapAuthError(error) : t('auth:errorSendingRecoveryEmail');
      setError(message);
      addToast(message || t('auth:errorSendingEmail'), 'error');
    }

    setLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (password !== confirmPassword) {
      const errorMsg = t('auth:passwordsDoNotMatch');
      setError(errorMsg);
      addToast(errorMsg, 'error');
      setLoading(false);
      return;
    }

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        // Sem isso o link de confirmação usa o Site URL do Supabase (que pode
        // apontar para localhost ou outro domínio).
        emailRedirectTo: window.location.origin,
        data: {
          first_name: firstName,
          last_name: lastName,
          username: username,
        },
      },
    });

    // Com confirmação de e-mail ligada, o Supabase NÃO devolve erro para um
    // e-mail já cadastrado: devolve um usuário "falso" com identities vazio e
    // não envia e-mail algum. Antes a UI dizia "conta criada" nesse caso.
    const alreadyRegistered = !signUpError && !!signUpData?.user
      && Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0;

    if (alreadyRegistered) {
      const message = t('auth:accountAlreadyExists');
      setError(message);
      addToast(message, 'error');
    } else if (signUpError) {
      const message = mapAuthError(signUpError);
      setError(message);
      addToast(message, 'error');
    } else {
      addToast(t('auth:accountCreatedSuccess'), 'success');
      setIsCreatingAccount(false);
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setFirstName('');
      setLastName('');
      setUsername('');
    }
    setLoading(false);
  };

  const features: AuthFeature[] = [
    {
      icon: <Icon><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></Icon>,
      title: t('auth:features.activeCommunity'),
      description: t('auth:features.activeCommunityDesc'),
    },
    {
      icon: <Icon><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></Icon>,
      title: t('auth:features.privacyFirst'),
      description: t('auth:features.privacyFirstDesc'),
    },
    {
      icon: <Icon><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></Icon>,
      title: t('auth:features.meaningfulConversations'),
      description: t('auth:features.meaningfulConversationsDesc'),
    },
    {
      icon: <Icon><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></Icon>,
      title: t('auth:features.trendingContent'),
      description: t('auth:features.trendingContentDesc'),
    },
  ];

  const renderFormContent = () => {
    if (isResettingPassword) {
      return (
        <>
          <AuthHeader title={t('auth:resetPassword')} subtitle={t('auth:resetPasswordInstructions')} />
          <form onSubmit={handlePasswordReset} className="vg-form vg-rise" style={rise(2)}>
            <AuthInput
              id="resetEmail"
              type="email"
              autoComplete="email"
              required
              label={t('auth:email')}
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
            />
            {error && <AuthMessage tone="error">{error}</AuthMessage>}
            {resetMessage && <AuthMessage tone="success">{resetMessage}</AuthMessage>}
            <AuthButton loading={loading}>{loading ? t('auth:sending') : t('auth:sendLink')}</AuthButton>
            <div className="vg-center">
              <AuthLink onClick={() => setIsResettingPassword(false)}>{t('auth:backToLogin')}</AuthLink>
            </div>
          </form>
        </>
      );
    }

    if (isCreatingAccount) {
      return (
        <>
          <AuthHeader title={t('auth:createAccount')} subtitle={t('auth:joinInvestigation')} />
          <form onSubmit={handleSignUp} className="vg-form vg-rise" style={rise(2)}>
            <div className="vg-grid2">
              <AuthInput id="firstName" required label={t('auth:firstName')} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              <AuthInput id="lastName" label={t('auth:lastName')} value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <AuthInput
              id="username-signup"
              name="username"
              autoComplete="username"
              required
              label={t('auth:username')}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <AuthInput
              id="email-signup"
              name="email"
              type="email"
              autoComplete="email"
              required
              label={t('auth:email')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <AuthInput
              id="password-signup"
              name="password"
              reveal
              autoComplete="new-password"
              required
              label={t('auth:password')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <AuthInput
              id="confirm-password-signup"
              name="confirmPassword"
              reveal
              autoComplete="new-password"
              required
              label={t('auth:confirmPassword')}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            {error && <AuthMessage tone="error">{error}</AuthMessage>}
            <AuthButton loading={loading}>{loading ? t('auth:creatingAccount') : t('auth:createAccountButton')}</AuthButton>
            <p className="vg-center">
              {t('auth:alreadyHaveAccount')}{' '}
              <AuthLink strong onClick={() => setIsCreatingAccount(false)}>{t('auth:signIn')}</AuthLink>
            </p>
          </form>
        </>
      );
    }

    return (
      <>
        <AuthHeader title={t('auth:welcomeBack')} subtitle={t('auth:signInToAccount')} />
        <form onSubmit={handleLogin} className="vg-form vg-rise" style={rise(2)}>
          <AuthInput
            id="email-address"
            name="email"
            type="email"
            autoComplete="email"
            required
            label={t('auth:email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <AuthInput
            id="password"
            reveal
            autoComplete="current-password"
            required
            label={t('auth:password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="vg-between">
            <AuthCheckbox
              id="keep-logged-in"
              label={t('auth:keepLoggedIn')}
              checked={keepLoggedIn}
              onChange={(e) => setKeepLoggedIn(e.target.checked)}
            />
            <AuthLink onClick={() => setIsResettingPassword(true)}>{t('auth:forgotPassword')}</AuthLink>
          </div>
          {error && <AuthMessage tone="error">{error}</AuthMessage>}
          {needsConfirmation && (
            <div className="vg-center">
              <AuthLink onClick={handleResendConfirmation} disabled={resending} style={{ textDecoration: 'underline' }}>
                {resending ? t('auth:resendingConfirmation') : t('auth:resendConfirmation')}
              </AuthLink>
            </div>
          )}
          <AuthButton loading={loading}>{loading ? t('auth:signingIn') : t('auth:signIn')}</AuthButton>
          <p className="vg-center">
            {t('auth:dontHaveAccount')}{' '}
            <AuthLink strong onClick={() => setIsCreatingAccount(true)}>{t('auth:signUp')}</AuthLink>
          </p>
        </form>
      </>
    );
  };

  return (
    <AuthPage>
      <AuthCard aside={<AuthBrandPanel tagline={t('auth:tagline')} features={features} />}>
        {renderFormContent()}
      </AuthCard>
    </AuthPage>
  );
};

export default Login;
