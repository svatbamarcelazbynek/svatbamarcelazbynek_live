import React, { ReactNode } from 'react';
import { Shield, LogIn, Home, UserX, AlertTriangle } from 'lucide-react';
import { Button } from './button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { Badge } from './badge';
import { ErrorBoundary } from './error-boundary';

interface AuthErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  redirectToLogin?: boolean;
  loginUrl?: string;
  onAuthError?: (error: Error) => void;
}

export function AuthErrorBoundary({ 
  children, 
  fallback, 
  redirectToLogin = true,
  loginUrl = '/login',
  onAuthError
}: AuthErrorBoundaryProps) {
  const handleAuthError = (error: Error) => {
    console.error('Authentication Error:', {
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      type: 'authentication'
    });

    // Clear potentially corrupted auth data
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');

    if (onAuthError) {
      onAuthError(error);
    }
  };

  const getAuthErrorType = (error: Error) => {
    const message = error.message.toLowerCase();
    
    if (message.includes('unauthorized') || message.includes('401')) {
      return 'unauthorized';
    }
    if (message.includes('forbidden') || message.includes('403')) {
      return 'forbidden';
    }
    if (message.includes('expired') || message.includes('token')) {
      return 'expired';
    }
    return 'generic';
  };

  const authFallback = (
    <div className="min-h-[300px] flex items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-purple-100 flex items-center justify-center mb-4">
            <Shield className="w-8 h-8 text-purple-600" />
          </div>
          <div className="flex items-center justify-center gap-2 mb-2">
            <CardTitle>Problém s přihlášením</CardTitle>
            <Badge variant="outline" className="text-purple-600 border-purple-200">
              <UserX className="w-3 h-3 mr-1" />
              Auth Error
            </Badge>
          </div>
          <CardDescription>
            Vaše relace vypršela nebo nemáte oprávnění k této akci.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
            <h4 className="font-medium text-purple-800 mb-1">Co se stalo:</h4>
            <ul className="text-sm text-purple-700 space-y-1">
              <li>• Vaše přihlášení vypršelo</li>
              <li>• Možná nemáte potřebná oprávnění</li>
              <li>• Došlo k problému s autentizací</li>
            </ul>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-2">
            {redirectToLogin && (
              <Button 
                onClick={() => window.location.href = loginUrl}
                className="flex-1"
                data-testid="button-login-auth"
              >
                <LogIn className="w-4 h-4 mr-2" />
                Přihlásit se
              </Button>
            )}
            
            <Button 
              onClick={() => window.location.href = '/'}
              variant="outline"
              className="flex-1"
              data-testid="button-home-auth"
            >
              <Home className="w-4 h-4 mr-2" />
              Domů
            </Button>
          </div>

          <div className="pt-2 border-t border-gray-200">
            <p className="text-xs text-gray-500 text-center">
              Pokud problém přetrvává, kontaktujte podporu
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <ErrorBoundary
      fallback={fallback || authFallback}
      onError={handleAuthError}
      errorBoundaryName="AuthErrorBoundary"
      enableRetry={false} // Don't allow retry for auth errors
    >
      {children}
    </ErrorBoundary>
  );
}