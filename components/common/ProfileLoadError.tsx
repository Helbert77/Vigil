import React from 'react';
import { useTranslation } from 'react-i18next';

interface ProfileLoadErrorProps {
  onRetry: () => void | Promise<void>;
  onLogout: () => void | Promise<void>;
}

/**
 * Exibida quando há sessão válida, mas o perfil (tabela `profiles`) não pôde
 * ser carregado. Evita o "loop silencioso" de voltar para a tela de login.
 */
const ProfileLoadError: React.FC<ProfileLoadErrorProps> = ({ onRetry, onLogout }) => {
  const { t } = useTranslation(['auth']);

  return (
    <div className="min-h-screen flex items-center justify-center bg-light-bg dark:bg-dark-bg p-4">
      <div className="w-full max-w-md p-8 space-y-6 bg-light-card dark:bg-dark-card rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 text-center">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
          {t('auth:profileLoadErrorTitle')}
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          {t('auth:profileLoadErrorDescription')}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => { void onRetry(); }}
            className="px-4 py-2 rounded-md text-sm font-medium text-white bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600"
          >
            {t('auth:tryAgain')}
          </button>
          <button
            type="button"
            onClick={() => { void onLogout(); }}
            className="px-4 py-2 rounded-md text-sm font-medium text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            {t('auth:signOut')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProfileLoadError;
