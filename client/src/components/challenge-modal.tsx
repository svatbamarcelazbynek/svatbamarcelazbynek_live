
import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import GlassButton from '@/components/ui/glass-button';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/auth-context';
import { 
  Camera, 
  Upload, 
  X, 
  CheckCircle, 
  AlertCircle,
  Trophy,
  Users,
  Lock,
  Star,
  Info,
  ArrowLeft
} from 'lucide-react';
import type { QuestChallenge } from '@shared/schema';

// Interface for photo analysis result
interface PhotoAnalysisResult {
  isVerified: boolean;
  confidence?: number;
  explanation?: string;
  photoId?: string;
  questId?: string;
}

// Interface for user progress data
interface QuestProgressData {
  questId: string;
  participantName: string;
  photosUploaded: number;
  isCompleted: boolean;
}

// Hook to detect mobile screens
const useMobile = () => {
  const [isMobile, setIsMobile] = useState(false);
  
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);
  
  return isMobile;
};

// Upload states
type UploadStage = 'idle' | 'uploading' | 'analyzing' | 'complete' | 'error';

// Modal views
type ModalView = 'info' | 'camera' | 'result';

interface ChallengeModalProps {
  challengeId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function ChallengeModal({ challengeId, isOpen, onClose }: ChallengeModalProps) {
  const isMobile = useMobile();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // View state management
  const [currentView, setCurrentView] = useState<ModalView>('info');
  
  // Upload state management
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadStage, setUploadStage] = useState<UploadStage>('idle');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState<string>("");
  const [analysisResult, setAnalysisResult] = useState<PhotoAnalysisResult | null>(null);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Fetch challenge details
  const { data: challenge, isLoading: challengeLoading } = useQuery<QuestChallenge>({
    queryKey: ['/api/quest-challenges', challengeId],
    enabled: !!challengeId && isOpen,
  });
  
  // Fetch user progress for this challenge
  const { data: userProgress, isLoading: progressLoading } = useQuery<QuestProgressData[]>({
    queryKey: ['/api/user/quest-progress', challengeId],
    enabled: !!challengeId && isOpen && !!user,
  });
  
  const isCompleted = Array.isArray(userProgress) && userProgress.some((p: QuestProgressData) => p.questId === challengeId && p.isCompleted);
  const isLocked = challenge && !(challenge as any).isUnlocked;
  
  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setCurrentView('info');
      resetUploadState();
    }
  }, [isOpen, challengeId]);
  
  // Cleanup preview URL when modal closes or URL changes
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);
  
  // Cleanup abort controller on unmount
  useEffect(() => {
    return () => {
      if (abortController) {
        abortController.abort();
      }
    };
  }, [abortController]);
  
  const resetUploadState = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
    }
    
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    
    setPreviewUrl(null);
    setSelectedFile(null);
    setAnalysisResult(null);
    setUploadStage('idle');
    setUploadProgress(0);
    setCurrentStep('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };
  
  // Handle file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Frontend validation
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: "Nepodporovaný formát souboru",
        description: "Povolené formáty: JPG, JPEG, PNG",
        variant: "destructive",
      });
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }
    
    // Check file size (5MB limit)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      toast({
        title: "Soubor je příliš velký",
        description: `Maximální velikost: 5MB. Váš soubor: ${(file.size / (1024 * 1024)).toFixed(1)}MB`,
        variant: "destructive",
      });
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }
    
    // Create preview URL and switch to camera view
    const newPreviewUrl = URL.createObjectURL(file);
    setPreviewUrl(newPreviewUrl);
    setSelectedFile(file);
    setAnalysisResult(null);
    setUploadStage('idle');
    setUploadProgress(0);
    setCurrentView('camera');
  };
  
  // Handle camera capture
  const handleCameraCapture = () => {
    if (fileInputRef.current) {
      fileInputRef.current.setAttribute('capture', 'environment');
      fileInputRef.current.click();
    }
  };
  
  // Handle file picker
  const handleFilePickerOpen = () => {
    if (fileInputRef.current) {
      fileInputRef.current.removeAttribute('capture');
      fileInputRef.current.click();
    }
  };
  
  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async () => {
      // Create abort controller
      const controller = new AbortController();
      setAbortController(controller);
      
      // Reset states
      setUploadStage('uploading');
      setUploadProgress(0);
      setCurrentStep("Připravuji nahrávání...");
      
      const file = selectedFile;
      if (!file) throw new Error('No file selected');
      
      // Create FormData
      const formData = new FormData();
      formData.append('photo', file);
      if (challenge?.id) {
        formData.append('questId', challenge.id);
      }
      
      // Simulated progress during preparation
      setCurrentStep("Připravuji soubor...");
      await new Promise(resolve => {
        let prepProgress = 0;
        const prepInterval = setInterval(() => {
          prepProgress += 2;
          setUploadProgress(Math.min(prepProgress, 20));
          if (prepProgress >= 20) {
            clearInterval(prepInterval);
            resolve(undefined);
          }
        }, 100);
      });
      
      setCurrentStep("Nahrávám fotku...");
      
      // Get auth token
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = {};
      
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      
      // Upload with abort signal
      const response = await fetch('/api/photos/upload', {
        method: 'POST',
        headers,
        body: formData,
        credentials: 'include',
        signal: controller.signal
      });
      
      setUploadProgress(50);
      setCurrentStep("AI analyzuje fotku...");
      
      if (!response.ok) {
        let error;
        try {
          error = await response.json();
        } catch {
          error = { message: `HTTP ${response.status}: ${response.statusText}` };
        }
        throw new Error(error.message || 'Upload failed');
      }
      
      // AI Analysis stage
      setUploadStage('analyzing');
      
      // Simulated analysis progress (50-90%)
      await new Promise(resolve => {
        let analysisProgress = 50;
        const analysisInterval = setInterval(() => {
          analysisProgress += 3;
          setUploadProgress(Math.min(analysisProgress, 90));
          
          if (analysisProgress >= 60) {
            setCurrentStep("Porovnávám s požadavky výzvy...");
          }
          if (analysisProgress >= 75) {
            setCurrentStep("Dokončuji vyhodnocení...");
          }
          if (analysisProgress >= 90) {
            clearInterval(analysisInterval);
            resolve(undefined);
          }
        }, 150);
      });
      
      setUploadProgress(100);
      setCurrentStep("Hotovo!");
      
      return await response.json();
    },
    onSuccess: (result) => {
      setUploadStage('complete');
      setAnalysisResult(result);
      setCurrentStep("Úspěšně dokončeno!");
      setCurrentView('result');
      
      toast({
        title: result.isVerified ? "Fotka přijata! 🎉" : "Fotka zamítnuta",
        description: result.isVerified 
          ? "Skvěle! Vaše fotka splňuje požadavky výzvy."
          : result.explanation || 'Fotka neodpovídá zadání výzvy.',
        variant: result.isVerified ? "default" : "destructive",
      });
      
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/photos'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user/quest-progress'] });
      queryClient.invalidateQueries({ queryKey: ['/api/quest-challenges'] });
    },
    onError: (error: Error) => {
      setUploadStage('error');
      console.error('Upload failed:', error);
      
      toast({
        title: "Chyba při nahrávání",
        description: error.message || "Něco se pokazilo. Zkuste to znovu.",
        variant: "destructive",
      });
    }
  });
  
  // Get challenge icon
  const getQuestIcon = (title: string) => {
    if (title?.includes('Ano') || title?.includes('polibek')) return Camera;
    if (title?.includes('prstýnek')) return Trophy;
    if (title?.includes('tanec')) return Users;
    if (title?.includes('hostů') || title?.includes('Skupin')) return Users;
    return Camera;
  };
  
  // Handle close modal
  const handleClose = () => {
    resetUploadState();
    onClose();
  };
  
  // Handle back navigation
  const handleBack = () => {
    if (currentView === 'camera') {
      setCurrentView('info');
      resetUploadState();
    } else if (currentView === 'result') {
      setCurrentView('info');
      resetUploadState();
    }
  };
  
  if (!isOpen || !challengeId) return null;
  
  // Content component that works for both Dialog and Sheet
  const ModalContent = () => (
    <div className="space-y-6">
      {/* Header with back button */}
      {currentView !== 'info' && (
        <div className="flex items-center gap-3 pb-4 border-b border-gray-200">
          <GlassButton
            variant="outline"
            size="sm"
            onClick={handleBack}
            className="p-2"
          >
            <ArrowLeft size={16} />
          </GlassButton>
          <h3 className="font-display font-semibold text-lg text-charcoal">
            {currentView === 'camera' ? 'Nahrát fotku' : 'Výsledek hodnocení'}
          </h3>
        </div>
      )}
      
      {/* Info View */}
      {currentView === 'info' && (
        <>
          {/* Challenge Info Header */}
          {challengeLoading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-8 bg-gray-200 rounded"></div>
              <div className="h-20 bg-gray-200 rounded"></div>
            </div>
          ) : challenge ? (
            <div className="space-y-6">
              {/* Challenge Header */}
              <div className="flex items-start gap-4">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-md ${
                  isCompleted 
                    ? 'bg-gradient-to-br from-romantic to-love' 
                    : isLocked
                      ? 'bg-gradient-to-br from-charcoal/40 to-charcoal/60'
                      : 'bg-gradient-to-br from-romantic to-love'
                }`}>
                  {isCompleted ? (
                    <CheckCircle className="text-white" size={24} />
                  ) : isLocked ? (
                    <Lock className="text-white" size={24} />
                  ) : (
                    (() => {
                      const Icon = getQuestIcon(challenge.title);
                      return <Icon className="text-white" size={24} />;
                    })()
                  )}
                </div>
                
                <div className="flex-1">
                  <h2 className="text-2xl font-display font-bold text-charcoal mb-3">
                    {challenge.title}
                  </h2>
                  <p className="text-charcoal/70 mb-4 text-lg">
                    {challenge.description}
                  </p>
                  
                  {/* Status and points */}
                  <div className="flex items-center gap-4 text-sm">
                    <div className={`px-3 py-2 rounded-full text-sm font-medium ${
                      isCompleted 
                        ? 'bg-romantic/20 text-romantic' 
                        : isLocked
                          ? 'bg-charcoal/20 text-charcoal/60'
                          : 'bg-blue-100 text-blue-800'
                    }`}>
                      {isCompleted ? '✅ Splněno' : isLocked ? '🔒 Uzamčeno' : '🎯 Aktivní'}
                    </div>
                    
                    <div className="flex items-center gap-2 text-romantic font-semibold">
                      <Trophy size={18} />
                      <span>+{challenge.points} bodů</span>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Requirements card */}
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-2xl border border-blue-200">
                <div className="flex items-center gap-2 mb-4">
                  <Info className="text-blue-600" size={20} />
                  <h4 className="font-semibold text-blue-900">Co potřebujeme na fotce</h4>
                </div>
                <div className="space-y-3 text-sm text-blue-800">
                  {(challenge.title.includes('Ano') || challenge.title.includes('polibek')) && (
                    <div className="space-y-2">
                      <p><strong>📸 Zachyťte:</strong> Okamžik "Ano" nebo první novomanželský polibek</p>
                      <p><strong>👰🤵 Kdo:</strong> Novomanželé během svatebního obřadu</p>
                      <p><strong>💝 Tip:</strong> Soustřeďte se na emoce a důležité okamžiky</p>
                    </div>
                  )}
                  {(challenge.title.includes('prstýnek') || challenge.title.includes('Výměna') || challenge.title.includes('rukou')) && (
                    <div className="space-y-2">
                      <p><strong>📸 Zachyťte:</strong> Detail snubních prstenů nebo rukou s prsteny</p>
                      <p><strong>👐 Kdo:</strong> Ruce novomanželů s viditelnými prsteny</p>
                      <p><strong>💝 Tip:</strong> Fotka musí být ostrá a detailní</p>
                    </div>
                  )}
                  {(challenge.title.includes('tanec') || challenge.title.includes('tančí')) && (
                    <div className="space-y-2">
                      <p><strong>📸 Zachyťte:</strong> Tanec na svatbě</p>
                      <p><strong>💃🕺 Kdo:</strong> Novomanželé nebo svatební hosté při tanci</p>
                      <p><strong>💝 Tip:</strong> Zachyťte pohyb a radost z tance</p>
                    </div>
                  )}
                  {!(challenge.title.includes('Ano') || challenge.title.includes('polibek') ||
                     challenge.title.includes('prstýnek') || challenge.title.includes('Výměna') ||
                     challenge.title.includes('rukou') || challenge.title.includes('tanec') ||
                     challenge.title.includes('tančí')) && (
                    <div className="space-y-2">
                      <p><strong>📸 Zachyťte:</strong> Fotku odpovídající tématu úkolu</p>
                      <p><strong>💝 Tip:</strong> Buďte kreativní, ale držte se tématu výzvy!</p>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Action buttons */}
              <div className="space-y-3">
                {!user ? (
                  <div className="text-center py-8">
                    <AlertCircle className="mx-auto text-amber-500 mb-4" size={48} />
                    <p className="text-charcoal/70">Pro nahrání fotky se musíte přihlásit</p>
                  </div>
                ) : isLocked ? (
                  <div className="text-center py-8">
                    <Lock className="mx-auto text-charcoal/60 mb-4" size={48} />
                    <p className="text-charcoal/70">Tato výzva je uzamčená</p>
                  </div>
                ) : isCompleted ? (
                  <div className="text-center py-8">
                    <CheckCircle className="mx-auto text-romantic mb-4" size={48} />
                    <p className="text-charcoal/70">Výzva již byla splněna! 🎉</p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <GlassButton
                        onClick={handleCameraCapture}
                        variant="primary"
                        size="lg"
                        className="min-h-[60px] text-base font-semibold"
                        data-testid="button-camera-capture"
                      >
                        <Camera size={24} />
                        <span>Vyfotit teď</span>
                      </GlassButton>
                      <GlassButton
                        onClick={handleFilePickerOpen}
                        variant="outline"
                        size="lg"
                        className="min-h-[60px] text-base font-semibold"
                        data-testid="button-file-picker"
                      >
                        <Upload size={24} />
                        <span>Vybrat z galerie</span>
                      </GlassButton>
                    </div>
                    
                    {/* Technical info */}
                    <div className="bg-gray-50 p-4 rounded-xl">
                      <p className="text-sm text-gray-600 text-center">
                        📱 Formáty: JPG, PNG • Maximální velikost: 5 MB
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : null}
        </>
      )}
      
      {/* Camera View */}
      {currentView === 'camera' && (
        <div className="space-y-6">
          {/* Photo preview */}
          {selectedFile && previewUrl && (
            <div className="space-y-4">
              <div className="relative">
                <img
                  src={previewUrl}
                  alt="Náhled fotky"
                  className="w-full h-80 object-cover rounded-2xl shadow-lg"
                  data-testid="img-photo-preview"
                />
                <div className="absolute top-3 right-3 bg-black/50 text-white text-sm px-3 py-1 rounded-full">
                  {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                </div>
              </div>
              
              <div className="bg-white/50 backdrop-blur-sm p-4 rounded-xl">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">📎</span>
                  <div className="flex-1">
                    <p className="font-medium text-charcoal">{selectedFile.name}</p>
                    <p className="text-sm text-charcoal/60">
                      {selectedFile.type} • {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {/* Upload controls */}
          <div className="space-y-4">
            {/* Upload button */}
            <GlassButton
              onClick={() => uploadMutation.mutate()}
              disabled={!selectedFile || uploadMutation.isPending}
              variant="primary"
              size="lg"
              className={`w-full min-h-[60px] text-lg font-semibold transition-all duration-300 ${
                selectedFile && uploadStage === 'idle'
                  ? 'animate-pulse ring-4 ring-romantic/30 shadow-lg shadow-romantic/30'
                  : ''
              }`}
              data-testid="button-upload-confirm"
            >
              {uploadStage === 'idle' && (
                <>
                  <Upload className="w-6 h-6" />
                  <span>Nahrát a vyhodnotit</span>
                </>
              )}
              {(uploadStage === 'uploading' || uploadStage === 'analyzing') && (
                <>
                  <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Vyhodnocuji...</span>
                </>
              )}
              {uploadStage === 'complete' && (
                <>
                  <CheckCircle className="w-6 h-6" />
                  <span>Hotovo!</span>
                </>
              )}
              {uploadStage === 'error' && (
                <>
                  <AlertCircle className="w-6 h-6" />
                  <span>Zkusit znovu</span>
                </>
              )}
            </GlassButton>
            
            {/* Change photo button */}
            <GlassButton
              onClick={() => {
                resetUploadState();
                setCurrentView('info');
              }}
              variant="outline"
              size="md"
              className="w-full"
              disabled={uploadStage === 'uploading' || uploadStage === 'analyzing'}
            >
              <Camera size={16} />
              <span>Vybrat jinou fotku</span>
            </GlassButton>
            
            {/* Upload progress */}
            {(uploadStage === 'uploading' || uploadStage === 'analyzing') && (
              <div className="space-y-3 bg-white/50 backdrop-blur-sm p-4 rounded-xl">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-charcoal/70">{currentStep}</span>
                  <span className="text-romantic font-medium">{uploadProgress}%</span>
                </div>
                <Progress value={uploadProgress} className="h-2" />
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* Result View */}
      {currentView === 'result' && analysisResult && (
        <div className="space-y-6">
          {analysisResult.isVerified ? (
            <div className="bg-gradient-to-br from-green-50 to-emerald-100 p-6 rounded-2xl border border-green-200">
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="text-white" size={32} />
                </div>
                <div>
                  <h3 className="text-2xl font-display font-bold text-green-900 mb-2">
                    Skvěle! Fotka přijata! 🎉
                  </h3>
                  <p className="text-green-800">
                    Vaše fotka splňuje požadavky výzvy a byla přidána do galerie.
                  </p>
                  {analysisResult.confidence && (
                    <p className="text-green-700 text-sm mt-3">
                      AI hodnocení: {Math.round(analysisResult.confidence * 100)}%
                    </p>
                  )}
                </div>
                {challenge && (
                  <div className="flex items-center justify-center gap-2 text-green-800 bg-green-200 px-4 py-2 rounded-full">
                    <Star className="text-gold" size={20} fill="currentColor" />
                    <span className="font-semibold">+{challenge.points} bodů získáno!</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-gradient-to-br from-red-50 to-pink-100 p-6 rounded-2xl border border-red-200">
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-red-500 rounded-full flex items-center justify-center mx-auto">
                  <AlertCircle className="text-white" size={32} />
                </div>
                <div>
                  <h3 className="text-2xl font-display font-bold text-red-900 mb-2">
                    Fotka neprošla hodnocením
                  </h3>
                  <p className="text-red-800">
                    {analysisResult.explanation || 'Fotka bohužel neodpovídá zadání výzvy. Zkuste vyfotografovat něco jiného.'}
                  </p>
                  {analysisResult.confidence && (
                    <p className="text-red-700 text-sm mt-3">
                      AI hodnocení: {Math.round(analysisResult.confidence * 100)}%
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
          
          {/* Action buttons */}
          <div className="space-y-3">
            {!analysisResult.isVerified && (
              <GlassButton
                onClick={() => {
                  resetUploadState();
                  setCurrentView('info');
                }}
                variant="primary"
                size="lg"
                className="w-full"
              >
                <Camera size={20} />
                <span>Zkusit znovu</span>
              </GlassButton>
            )}
            
            <GlassButton
              onClick={handleClose}
              variant="outline"
              size="lg"
              className="w-full"
            >
              <span>{analysisResult.isVerified ? 'Zavřít' : 'Zavřít a zkusit později'}</span>
            </GlassButton>
          </div>
        </div>
      )}
      
      {/* Hidden file input */}
      <Input
        type="file"
        accept="image/jpeg,image/jpg,image/png"
        ref={fileInputRef}
        onChange={handleFileSelect}
        className="hidden"
        data-testid="input-file-photo"
      />
    </div>
  );
  
  // Render appropriate modal type based on screen size
  return isMobile ? (
    <Sheet open={isOpen} onOpenChange={handleClose}>
      <SheetContent 
        side="bottom" 
        className="max-h-[95vh] overflow-y-auto"
        data-testid="challenge-sheet-mobile"
      >
        <SheetHeader>
          <SheetTitle>Fotografická výzva</SheetTitle>
        </SheetHeader>
        <ModalContent />
      </SheetContent>
    </Sheet>
  ) : (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent 
        className="max-w-2xl max-h-[95vh] overflow-y-auto"
        data-testid="challenge-dialog-desktop"
      >
        <DialogHeader>
          <DialogTitle>Fotografická výzva</DialogTitle>
        </DialogHeader>
        <ModalContent />
      </DialogContent>
    </Dialog>
  );
}
