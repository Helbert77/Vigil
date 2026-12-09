import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/useToast';
import { LogoIcon } from '@/components/icons/LogoIcon';
import { Icon } from '@/components/icons/Icon';
import { EyeIcon } from '@/components/icons/EyeIcon';
import { EyeOffIcon } from '@/components/icons/EyeOffIcon';
import { useTranslation } from 'react-i18next';

// Ícones para os cartões de recursos
const UsersIcon = () => <Icon className="h-8 w-8 mb-4"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></Icon>;
const ShieldIcon = () => <Icon className="h-8 w-8 mb-4"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></Icon>;
const MessageSquareIcon = () => <Icon className="h-8 w-8 mb-4"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></Icon>;
const TrendingUpIcon = () => <Icon className="h-8 w-8 mb-4"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></Icon>;

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

const FeatureCard: React.FC<FeatureCardProps> = ({ icon, title, children }) => (
  <div className="bg-white/10 backdrop-blur-sm p-6 rounded-lg text-center flex flex-col items-center">
    {icon}
    <h3 className="font-bold text-lg mb-2">{title}</h3>
    <p className="text-sm text-white/80">{children}</p>
  </div>
);

const Login: React.FC = () => {
  const { addToast } = useToast();
  const { t } = useTranslation(['auth', 'common', 'errors']);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [keepLoggedIn, setKeepLoggedIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estados para controlar visibilidade das senhas
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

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

  const renderFormContent = () => {
    if (isResettingPassword) {
      return (
        <>
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white">{t('auth:resetPassword')}</h2>
            <p className="mt-2 text-gray-600 dark:text-gray-400">{t('auth:resetPasswordInstructions')}</p>
          </div>
          <form onSubmit={handlePasswordReset} className="space-y-6">
            <div>
              <label htmlFor="resetEmail" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('auth:email')}</label>
              <input
                id="resetEmail"
                name="resetEmail"
                type="email"
                autoComplete="email"
                required
                className="mt-1 appearance-none block w-full px-3 py-2 border border-light-border dark:border-dark-border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm bg-light-bg dark:bg-dark-bg text-gray-900 dark:text-gray-200"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
              />
            </div>
            {error && <p className="text-red-500 text-sm text-center">{error}</p>}
            {resetMessage && <p className="text-green-500 text-sm text-center">{resetMessage}</p>}
            <button type="submit" disabled={loading} className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50">
              {loading ? t('auth:sending') : t('auth:sendLink')}
            </button>
            <div className="text-center text-sm">
              <button type="button" onClick={() => setIsResettingPassword(false)} className="font-medium text-primary hover:text-gray-600 dark:hover:text-gray-400">{t('auth:backToLogin')}</button>
            </div>
          </form>
        </>
      );
    }

    if (isCreatingAccount) {
      return (
        <>
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white">{t('auth:createAccount')}</h2>
            <p className="mt-2 text-gray-600 dark:text-gray-400">{t('auth:joinInvestigation')}</p>
          </div>
          <form onSubmit={handleSignUp} className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-1">
                <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('auth:firstName')}</label>
                <input id="firstName" name="firstName" type="text" required className="mt-1 w-full px-3 py-2 border border-light-border dark:border-dark-border rounded-md shadow-sm bg-light-bg dark:bg-dark-bg text-gray-900 dark:text-gray-200" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </div>
              <div className="flex-1">
                <label htmlFor="lastName" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('auth:lastName')}</label>
                <input id="lastName" name="lastName" type="text" className="mt-1 w-full px-3 py-2 border border-light-border dark:border-dark-border rounded-md shadow-sm bg-light-bg dark:bg-dark-bg text-gray-900 dark:text-gray-200" value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </div>
            </div>
            <div>
              <label htmlFor="username-signup" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('auth:username')}</label>
              <input
                id="username-signup"
                name="username"
                type="text"
                autoComplete="username"
                required
                className="mt-1 w-full px-3 py-2 border border-light-border dark:border-dark-border rounded-md shadow-sm bg-light-bg dark:bg-dark-bg text-gray-900 dark:text-gray-200"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="email-signup" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('auth:email')}</label>
              <input
                id="email-signup"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="mt-1 w-full px-3 py-2 border border-light-border dark:border-dark-border rounded-md shadow-sm bg-light-bg dark:bg-dark-bg text-gray-900 dark:text-gray-200"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="password-signup" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('auth:password')}</label>
              <div className="relative">
                <input
                  id="password-signup"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  className="mt-1 w-full px-3 py-2 pr-10 border border-light-border dark:border-dark-border rounded-md shadow-sm bg-light-bg dark:bg-dark-bg text-gray-900 dark:text-gray-200"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOffIcon className="h-5 w-5 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300" />
                  ) : (
                    <EyeIcon className="h-5 w-5 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300" />
                  )}
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="confirm-password-signup" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('auth:confirmPassword')}</label>
              <div className="relative">
                <input
                  id="confirm-password-signup"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  className="mt-1 w-full px-3 py-2 pr-10 border border-light-border dark:border-dark-border rounded-md shadow-sm bg-light-bg dark:bg-dark-bg text-gray-900 dark:text-gray-200"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? (
                    <EyeOffIcon className="h-5 w-5 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300" />
                  ) : (
                    <EyeIcon className="h-5 w-5 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300" />
                  )}
                </button>
              </div>
            </div>
            {error && <p className="text-red-500 text-sm text-center">{error}</p>}
            <button type="submit" disabled={loading} className="w-full py-2 px-4 rounded-md shadow-sm text-white bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 disabled:opacity-50">
              {loading ? t('auth:creatingAccount') : t('auth:createAccountButton')}
            </button>
            <div className="text-center text-sm">
              <p className="text-gray-600 dark:text-gray-400">{t('auth:alreadyHaveAccount')} <button type="button" onClick={() => setIsCreatingAccount(false)} className="font-medium text-primary hover:text-gray-600 dark:hover:text-gray-400">{t('auth:signIn')}</button></p>
            </div>
          </form>
        </>
      );
    }

    return (
      <>
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white">{t('auth:welcomeBack')}</h2>
          <p className="mt-2 text-gray-600 dark:text-gray-400">{t('auth:signInToAccount')}</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label htmlFor="email-address" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('auth:email')}</label>
            <input
              id="email-address"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="mt-1 appearance-none block w-full px-3 py-2 border border-light-border dark:border-dark-border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm bg-light-bg dark:bg-dark-bg text-gray-900 dark:text-gray-200"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t('auth:password')}</label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                className="mt-1 appearance-none block w-full px-3 py-2 pr-10 border border-light-border dark:border-dark-border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm bg-light-bg dark:bg-dark-bg text-gray-900 dark:text-gray-200"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 pr-3 flex items-center"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOffIcon className="h-5 w-5 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300" />
                ) : (
                  <EyeIcon className="h-5 w-5 text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300" />
                )}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <input id="keep-logged-in" name="keep-logged-in" type="checkbox" className="h-4 w-4 text-primary focus:ring-primary border-gray-300 dark:border-gray-600 rounded bg-light-bg dark:bg-dark-bg" checked={keepLoggedIn} onChange={(e) => setKeepLoggedIn(e.target.checked)} />
              <label htmlFor="keep-logged-in" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">{t('auth:keepLoggedIn')}</label>
            </div>
            <div className="text-sm">
              <button type="button" onClick={() => setIsResettingPassword(true)} className="font-medium text-primary hover:text-gray-600 dark:hover:text-gray-400">{t('auth:forgotPassword')}</button>
            </div>
          </div>
          {error && <p className="text-red-500 text-sm text-center">{error}</p>}
          {needsConfirmation && (
            <div className="text-center">
              <button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resending}
                className="text-sm font-medium text-primary hover:text-gray-600 dark:hover:text-gray-400 underline disabled:opacity-50"
              >
                {resending ? t('auth:resendingConfirmation') : t('auth:resendConfirmation')}
              </button>
            </div>
          )}
          <button type="submit" disabled={loading} className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50">
            {loading ? t('auth:signingIn') : t('auth:signIn')}
          </button>
          <div className="text-center text-sm">
            <p className="text-gray-600 dark:text-gray-400">{t('auth:dontHaveAccount')} <button type="button" onClick={() => setIsCreatingAccount(true)} className="font-medium text-primary hover:text-gray-600 dark:hover:text-gray-400">{t('auth:signUp')}</button></p>
          </div>
        </form>
      </>
    );
  };

  return (
    <div className="min-h-screen bg-light-bg dark:bg-dark-bg flex items-center justify-center p-4">
      <div className="w-full max-w-6xl flex flex-col md:flex-row bg-light-card dark:bg-dark-card rounded-2xl shadow-2xl overflow-hidden">
        {/* Left Section: Form */}
        <div className="w-full md:w-1/2 p-8 lg:p-12 flex flex-col justify-center order-2 md:order-1">
          <div className="mx-auto w-full max-w-md">
            <div className="flex justify-center mb-6">
              <LogoIcon className="h-24 w-24" />
            </div>
            {renderFormContent()}
          </div>
        </div>

        {/* Right Section: Features */}
        <div className="w-full md:w-1/2 p-8 lg:p-12 flex flex-col justify-center items-center text-center bg-gradient-to-br from-purple-600 to-blue-500 text-white order-1 md:order-2">
          <h1 className="text-3xl font-bold mb-4">{t('auth:tagline')}</h1>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-8 w-full">
            <FeatureCard icon={<UsersIcon />} title={t('auth:features.activeCommunity')}>
              {t('auth:features.activeCommunityDesc')}
            </FeatureCard>
            <FeatureCard icon={<ShieldIcon />} title={t('auth:features.privacyFirst')}>
              {t('auth:features.privacyFirstDesc')}
            </FeatureCard>
            <FeatureCard icon={<MessageSquareIcon />} title={t('auth:features.meaningfulConversations')}>
              {t('auth:features.meaningfulConversationsDesc')}
            </FeatureCard>
            <FeatureCard icon={<TrendingUpIcon />} title={t('auth:features.trendingContent')}>
              {t('auth:features.trendingContentDesc')}
            </FeatureCard>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;