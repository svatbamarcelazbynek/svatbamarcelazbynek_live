import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home, ArrowLeft, WifiOff, Database, Shield, Camera } from 'lucide-react';
import { Button } from './button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { Badge } from './badge';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  enableRetry?: boolean;
  retryText?: string;
  errorBoundaryName?: string;
  showErrorDetails?: boolean;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
  retryCount: number;
  errorType: 'network' | 'database' | 'auth' | 'upload' | 'generic';
}

class ErrorBoundary extends Component<Props, State> {
  private retryTimeoutId: NodeJS.Timeout | null = null;

  constructor(props: Props) {
    super(props);
    this.state = { 
      hasError: false, 
      retryCount: 0,
      errorType: 'generic'
    };
  }

  static getDerivedStateFromError(error: Error): State {
    const errorType = ErrorBoundary.categorizeError(error);
    return { 
      hasError: true, 
      error, 
      retryCount: 0,
      errorType
    };
  }

  static categorizeError(error: Error): 'network' | 'database' | 'auth' | 'upload' | 'generic' {
    const message = error.message.toLowerCase();
    const stack = error.stack?.toLowerCase() || '';
    
    if (message.includes('network') || message.includes('fetch') || message.includes('connection') || 
        message.includes('timeout') || stack.includes('fetch')) {
      return 'network';
    }
    
    if (message.includes('database') || message.includes('sql') || message.includes('query') ||
        message.includes('connection string') || stack.includes('database')) {
      return 'database';
    }
    
    if (message.includes('unauthorized') || message.includes('403') || message.includes('401') ||
        message.includes('authentication') || message.includes('login')) {
      return 'auth';
    }
    
    if (message.includes('upload') || message.includes('file') || message.includes('multer') ||
        message.includes('photo') || stack.includes('upload')) {
      return 'upload';
    }
    
    return 'generic';
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Ignore Eruda dev tools errors
    if (error.stack?.includes('eruda.js') || error.message.includes('e.set is not a function')) {
      console.warn('Ignoring Eruda dev tools error:', error.message);
      // Reset error state to prevent showing error boundary
      this.setState({ hasError: false, error: undefined, errorInfo: undefined });
      return;
    }
    
    console.error('Error caught by boundary:', error, errorInfo);
    this.setState({ errorInfo });
    
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
    
    // Log error for monitoring
    this.logErrorToService(error, errorInfo);
  }

  private logErrorToService = (error: Error, errorInfo: ErrorInfo) => {
    // In a real app, this would send to an error monitoring service
    const errorReport = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      errorBoundary: this.props.errorBoundaryName || 'unknown',
      url: window.location.href,
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString(),
      errorType: this.state.errorType
    };
    
    console.warn('Error reported:', errorReport);
  };

  private handleRetry = () => {
    this.setState({ 
      hasError: false, 
      error: undefined, 
      errorInfo: undefined,
      retryCount: this.state.retryCount + 1 
    });
  };

  private handleGoHome = () => {
    window.location.href = '/';
  };

  private handleGoBack = () => {
    window.history.back();
  };

  private getErrorConfig = () => {
    const { errorType } = this.state;
    
    switch (errorType) {
      case 'network':
        return {
          icon: WifiOff,
          title: 'Problém s připojením',
          description: 'Nepodařilo se navázat spojení se serverem. Zkontrolujte připojení k internetu.',
          color: 'text-orange-600',
          bgColor: 'bg-orange-100',
          canRetry: true
        };
      case 'database':
        return {
          icon: Database,
          title: 'Problém s databází',
          description: 'Nepodařilo se načíst data z databáze. Problém může být dočasný.',
          color: 'text-blue-600',
          bgColor: 'bg-blue-100',
          canRetry: true
        };
      case 'auth':
        return {
          icon: Shield,
          title: 'Problém s přihlášením',
          description: 'Vaše relace vypršela nebo nemáte oprávnění k této akci.',
          color: 'text-purple-600',
          bgColor: 'bg-purple-100',
          canRetry: false
        };
      case 'upload':
        return {
          icon: Camera,
          title: 'Problém s nahráváním',
          description: 'Nepodařilo se nahrát soubor. Zkuste soubor menší velikosti.',
          color: 'text-green-600',
          bgColor: 'bg-green-100',
          canRetry: true
        };
      default:
        return {
          icon: AlertTriangle,
          title: 'Něco se pokazilo',
          description: 'Došlo k neočekávané chybě. Zkuste prosím obnovit stránku.',
          color: 'text-red-600',
          bgColor: 'bg-red-100',
          canRetry: true
        };
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const errorConfig = this.getErrorConfig();
      const Icon = errorConfig.icon;
      const canRetry = this.props.enableRetry !== false && errorConfig.canRetry && this.state.retryCount < 3;

      return (
        <div className="min-h-[400px] flex items-center justify-center p-4">
          <Card className="w-full max-w-lg">
            <CardHeader className="text-center">
              <div className={`mx-auto w-16 h-16 rounded-full ${errorConfig.bgColor} flex items-center justify-center mb-4`}>
                <Icon className={`w-8 h-8 ${errorConfig.color}`} />
              </div>
              <div className="flex items-center justify-center gap-2 mb-2">
                <CardTitle>{errorConfig.title}</CardTitle>
                <Badge variant="outline" className="text-xs">
                  {this.state.errorType}
                </Badge>
              </div>
              <CardDescription className="text-base">
                {errorConfig.description}
              </CardDescription>
              {this.state.retryCount > 0 && (
                <div className="mt-2 text-sm text-muted-foreground">
                  Pokus č. {this.state.retryCount + 1}
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                {canRetry && (
                  <Button 
                    onClick={this.handleRetry}
                    className="flex-1"
                    data-testid="button-retry-error"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    {this.props.retryText || 'Zkusit znovu'}
                  </Button>
                )}
                
                <Button 
                  onClick={this.handleGoHome}
                  variant="outline"
                  className="flex-1"
                  data-testid="button-go-home"
                >
                  <Home className="w-4 h-4 mr-2" />
                  Domů
                </Button>
                
                <Button 
                  onClick={this.handleGoBack}
                  variant="outline"
                  className="flex-1"
                  data-testid="button-go-back"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Zpět
                </Button>
              </div>
              
              {(process.env.NODE_ENV === 'development' || this.props.showErrorDetails) && this.state.error && (
                <details className="mt-4 text-left">
                  <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground transition-colors">
                    Technické detaily {process.env.NODE_ENV === 'development' ? '(pouze ve vývoji)' : ''}
                  </summary>
                  <div className="mt-3 space-y-2">
                    <div className="text-xs bg-gray-100 dark:bg-gray-800 p-3 rounded border">
                      <div className="font-semibold mb-1">Chybová zpráva:</div>
                      <div className="font-mono text-red-600 dark:text-red-400">{this.state.error.message}</div>
                    </div>
                    {this.state.error.stack && (
                      <div className="text-xs bg-gray-100 dark:bg-gray-800 p-3 rounded border">
                        <div className="font-semibold mb-1">Stack trace:</div>
                        <pre className="font-mono text-gray-600 dark:text-gray-400 overflow-auto max-h-32">
                          {this.state.error.stack}
                        </pre>
                      </div>
                    )}
                    {this.state.errorInfo && (
                      <div className="text-xs bg-gray-100 dark:bg-gray-800 p-3 rounded border">
                        <div className="font-semibold mb-1">Component stack:</div>
                        <pre className="font-mono text-gray-600 dark:text-gray-400 overflow-auto max-h-32">
                          {this.state.errorInfo.componentStack}
                        </pre>
                      </div>
                    )}
                  </div>
                </details>
              )}
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

export { ErrorBoundary };