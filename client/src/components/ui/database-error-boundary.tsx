import React, { ReactNode } from 'react';
import { Database, RefreshCw, Home, AlertCircle } from 'lucide-react';
import { Button } from './button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { ErrorBoundary } from './error-boundary';

interface DatabaseErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onRetry?: () => void;
  retryText?: string;
}

export function DatabaseErrorBoundary({ 
  children, 
  fallback, 
  onRetry,
  retryText = "Obnovit data"
}: DatabaseErrorBoundaryProps) {
  const handleDatabaseError = (error: Error) => {
    // Log database-specific error details
    console.error('Database Error:', {
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      type: 'database'
    });
  };

  const databaseFallback = (
    <div className="min-h-[300px] flex items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mb-4">
            <Database className="w-8 h-8 text-blue-600" />
          </div>
          <CardTitle className="flex items-center justify-center gap-2">
            <AlertCircle className="w-5 h-5 text-blue-600" />
            Problém s databází
          </CardTitle>
          <CardDescription>
            Nepodařilo se načíst data z databáze. Tento problém může být dočasný.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <h4 className="font-medium text-blue-800 mb-1">Co můžete zkusit:</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Obnovte stránku nebo data</li>
              <li>• Zkontrolujte připojení k internetu</li>
              <li>• Zkuste to za několik minut</li>
            </ul>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-2">
            {onRetry && (
              <Button 
                onClick={onRetry}
                className="flex-1"
                data-testid="button-retry-database"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                {retryText}
              </Button>
            )}
            
            <Button 
              onClick={() => window.location.href = '/'}
              variant="outline"
              className="flex-1"
              data-testid="button-home-database"
            >
              <Home className="w-4 h-4 mr-2" />
              Domů
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <ErrorBoundary
      fallback={fallback || databaseFallback}
      onError={handleDatabaseError}
      errorBoundaryName="DatabaseErrorBoundary"
      enableRetry={true}
      retryText={retryText}
    >
      {children}
    </ErrorBoundary>
  );
}