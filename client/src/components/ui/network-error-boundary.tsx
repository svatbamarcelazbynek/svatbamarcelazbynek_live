import React, { ReactNode, useState, useEffect } from 'react';
import { WifiOff, RefreshCw, Home, AlertTriangle, CheckCircle } from 'lucide-react';
import { Button } from './button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { Badge } from './badge';
import { ErrorBoundary } from './error-boundary';

interface NetworkErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onRetry?: () => void;
  enableOfflineDetection?: boolean;
}

export function NetworkErrorBoundary({ 
  children, 
  fallback, 
  onRetry,
  enableOfflineDetection = true 
}: NetworkErrorBoundaryProps) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [connectionQuality, setConnectionQuality] = useState<'good' | 'slow' | 'poor'>('good');

  useEffect(() => {
    if (!enableOfflineDetection) return;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Test connection quality
    const testConnection = async () => {
      try {
        const start = Date.now();
        await fetch('/api/health', { 
          method: 'HEAD',
          cache: 'no-cache'
        });
        const duration = Date.now() - start;
        
        if (duration < 500) {
          setConnectionQuality('good');
        } else if (duration < 2000) {
          setConnectionQuality('slow');
        } else {
          setConnectionQuality('poor');
        }
      } catch {
        setConnectionQuality('poor');
      }
    };

    const interval = setInterval(testConnection, 10000); // Test every 10 seconds

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [enableOfflineDetection]);

  const handleNetworkError = (error: Error) => {
    console.error('Network Error:', {
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      type: 'network',
      isOnline,
      connectionQuality
    });
  };

  const getConnectionStatus = () => {
    if (!isOnline) {
      return {
        icon: WifiOff,
        text: 'Offline',
        color: 'bg-red-100 text-red-800',
      };
    }

    switch (connectionQuality) {
      case 'good':
        return {
          icon: CheckCircle,
          text: 'Dobré připojení',
          color: 'bg-green-100 text-green-800',
        };
      case 'slow':
        return {
          icon: AlertTriangle,
          text: 'Pomalé připojení',
          color: 'bg-yellow-100 text-yellow-800',
        };
      case 'poor':
        return {
          icon: WifiOff,
          text: 'Špatné připojení',
          color: 'bg-red-100 text-red-800',
        };
    }
  };

  const connectionStatus = getConnectionStatus();
  const ConnectionIcon = connectionStatus.icon;

  const networkFallback = (
    <div className="min-h-[300px] flex items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-orange-100 flex items-center justify-center mb-4">
            <WifiOff className="w-8 h-8 text-orange-600" />
          </div>
          <div className="flex items-center justify-center gap-2 mb-2">
            <CardTitle>Problém s připojením</CardTitle>
            <Badge className={connectionStatus.color}>
              <ConnectionIcon className="w-3 h-3 mr-1" />
              {connectionStatus.text}
            </Badge>
          </div>
          <CardDescription>
            {!isOnline 
              ? "Vypadá to, že jste offline. Zkontrolujte připojení k internetu."
              : "Nepodařilo se navázat spojení se serverem. Zkontrolujte připojení k internetu."
            }
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
            <h4 className="font-medium text-orange-800 mb-1">Co můžete zkusit:</h4>
            <ul className="text-sm text-orange-700 space-y-1">
              <li>• Zkontrolujte připojení Wi-Fi nebo mobilní data</li>
              <li>• Obnovte stránku</li>
              <li>• Zkuste to za několik sekund</li>
              {connectionQuality === 'poor' && (
                <li>• Přejděte na místo s lepším signálem</li>
              )}
            </ul>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-2">
            {(onRetry || isOnline) && (
              <Button 
                onClick={onRetry || (() => window.location.reload())}
                className="flex-1"
                disabled={!isOnline}
                data-testid="button-retry-network"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Zkusit znovu
              </Button>
            )}
            
            <Button 
              onClick={() => window.location.href = '/'}
              variant="outline"
              className="flex-1"
              data-testid="button-home-network"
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
      fallback={fallback || networkFallback}
      onError={handleNetworkError}
      errorBoundaryName="NetworkErrorBoundary"
      enableRetry={true}
      retryText="Zkusit znovu"
    >
      {children}
    </ErrorBoundary>
  );
}