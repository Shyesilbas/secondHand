import React from 'react';
import i18n from '../../i18n.js';
import logger from '../utils/logger.js';
import { buttonClasses } from './ui/buttonStyles.js';
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }
  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error,
    };
  }
  componentDidCatch(error, errorInfo) {
    logger.error('React Error Boundary caught:', error, errorInfo);
    this.setState({
      errorInfo,
    });

    // Production'da error tracking service'e gönder
    if (import.meta.env.PROD) {
      // Sentry, LogRocket, etc.
      // Example: Sentry.captureException(error, { extra: errorInfo });
    }
  }
  handleRefresh = () => {
    window.location.reload();
  };
  handleGoHome = () => {
    window.location.href = '/';
  };
  render() {
    const t = i18n.t.bind(i18n);

    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background-page px-4">
          <div className="w-full max-w-md text-center">
            <h1 className="text-2xl font-semibold text-text-primary">{t('something_went_wrong')}</h1>
            <p className="mt-2 text-sm text-text-secondary">{t('we_re_sorry_for_the_inconvenience_please')}</p>
            <div className="mt-6 flex justify-center gap-3">
              <button type="button" onClick={this.handleRefresh} className={buttonClasses('primary')}>
                {t('refresh_page')}
              </button>
              <button type="button" onClick={this.handleGoHome} className={buttonClasses('secondary')}>
                {t('go_home')}
              </button>
            </div>

            {/* Development Error Details */}
            {import.meta.env.DEV && this.state.error && (
              <details className="mt-8 text-left">
                <summary className="text-sm text-text-secondary cursor-pointer hover:text-text-primary">
                  {t('error_details_development_only')}
                </summary>
                <div className="mt-2 space-y-2">
                  <pre className="text-xs bg-background-tertiary p-2 rounded overflow-auto max-h-40">
                    {this.state.error.toString()}
                  </pre>
                  {this.state.errorInfo && (
                    <pre className="text-xs bg-background-tertiary p-2 rounded overflow-auto max-h-40">
                      {this.state.errorInfo.componentStack}
                    </pre>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
export default ErrorBoundary;
