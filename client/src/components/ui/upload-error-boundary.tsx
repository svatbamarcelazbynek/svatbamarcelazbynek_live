import React, { ReactNode } from 'react';
import { Camera, Upload, RefreshCw, Home, FileX, AlertTriangle } from 'lucide-react';
import { Button } from './button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { Badge } from './badge';
import { ErrorBoundary } from './error-boundary';

interface UploadErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onRetry?: () => void;
  onClearFile?: () => void;
  maxRetries?: number;
}

export function UploadErrorBoundary({ 
  children, 
  fallback, 
  onRetry,
  onClearFile,
  maxRetries = 3
}: UploadErrorBoundaryProps) {
  const handleUploadError = (error: Error) => {
    console.error('Upload Error:', {
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      type: 'upload'
    });
  };

  const getUploadErrorType = (error: Error) => {
    const message = error.message.toLowerCase();
    
    if (message.includes('size') || message.includes('velký')) {
      return 'file_size';
    }
    if (message.includes('type') || message.includes('format')) {
      return 'file_type';
    }
    if (message.includes('network') || message.includes('timeout')) {
      return 'network';
    }
    if (message.includes('server') || message.includes('500')) {
      return 'server';
    }
    return 'generic';
  };

  const uploadFallback = (
    <div className="min-h-[300px] flex items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mb-4">
            <Camera className="w-8 h-8 text-green-600" />
          </div>
          <div className="flex items-center justify-center gap-2 mb-2">
            <CardTitle>Problém s nahráváním</CardTitle>
            <Badge variant="outline" className="text-green-600 border-green-200">
              <FileX className="w-3 h-3 mr-1" />
              Upload Error
            </Badge>
          </div>
          <CardDescription>
            Nepodařilo se nahrát soubor. Zkuste soubor menší velikosti nebo jiný formát.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="bg-green-50 border border-green-200 rounded-lg p-3">
            <h4 className="font-medium text-green-800 mb-1">Možné příčiny:</h4>
            <ul className="text-sm text-green-700 space-y-1">
              <li>• Soubor je příliš velký (max 5MB)</li>
              <li>• Nepodporovaný formát (povolené: JPG, PNG)</li>
              <li>• Problém s připojením k internetu</li>
              <li>• Dočasný problém serveru</li>
            </ul>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <h4 className="font-medium text-blue-800 mb-1">Co můžete zkusit:</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Zmenšete velikost obrázku</li>
              <li>• Zkuste jiný obrázek</li>
              <li>• Zkontrolujte připojení k internetu</li>
              <li>• Zkuste to za chvilku</li>
            </ul>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-2">
            {onRetry && (
              <Button 
                onClick={onRetry}
                className="flex-1"
                data-testid="button-retry-upload"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Zkusit znovu
              </Button>
            )}
            
            {onClearFile && (
              <Button 
                onClick={onClearFile}
                variant="outline"
                className="flex-1"
                data-testid="button-clear-file"
              >
                <Upload className="w-4 h-4 mr-2" />
                Nový soubor
              </Button>
            )}
            
            <Button 
              onClick={() => window.location.href = '/'}
              variant="outline"
              className="flex-1"
              data-testid="button-home-upload"
            >
              <Home className="w-4 h-4 mr-2" />
              Domů
            </Button>
          </div>

          <div className="pt-2 border-t border-gray-200">
            <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
              <AlertTriangle className="w-3 h-3" />
              Podporované formáty: JPG, PNG (max 5MB)
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <ErrorBoundary
      fallback={fallback || uploadFallback}
      onError={handleUploadError}
      errorBoundaryName="UploadErrorBoundary"
      enableRetry={true}
      retryText="Zkusit znovu"
    >
      {children}
    </ErrorBoundary>
  );
}