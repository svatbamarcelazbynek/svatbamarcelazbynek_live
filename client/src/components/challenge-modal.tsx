import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import GlassButton from '@/components/ui/glass-button';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/auth-context';
import { 
  Camera, 
  Upload, 
  X, 
  CheckCircle, 
  AlertCircle, 
  Info,
  Trophy,
  Users,
  Lock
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

// Upload states for finite state machine
type UploadStage = 'idle' | 'uploading' | 'analyzing' | 'verifying' | 'complete' | 'error';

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
  
  // Handle file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Frontend validation
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
      
      if (!allowedTypes.includes(file.type)) {
        toast({
          title: "Nepodporovaný formát souboru",
          description: `Povolené formáty: JPG, JPEG, PNG`,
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
      
      // Create preview URL
      const newPreviewUrl = URL.createObjectURL(file);
      setPreviewUrl(newPreviewUrl);
      setSelectedFile(file);
      setAnalysisResult(null);
      setUploadStage('idle');
      setUploadProgress(0);
    }
  };
  
  // Handle cancel selection
  const handleCancelSelection = () => {
    // Abort ongoing upload if any
    if (abortController) {
      abortController.abort();
      setAbortController(null);
    }
    
    // Reset state (URL cleanup handled by useEffect)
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
          prepProgress += 1;
          setUploadProgress(Math.min(prepProgress, 8));
          if (prepProgress >= 8) {
            clearInterval(prepInterval);
            resolve(undefined);
          }
        }, 50);
      });
      
      setCurrentStep("Nahrávám soubor...");
      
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
      
      setUploadProgress(35);
      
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
      setCurrentStep("AI analyzuje obsah fotky...");
      
      // Simulated analysis progress (35-65%)
      await new Promise(resolve => {
        let analysisProgress = 35;
        const analysisInterval = setInterval(() => {
          analysisProgress += 1.5;
          setUploadProgress(Math.min(analysisProgress, 65));
          
          if (analysisProgress >= 45) {
            setCurrentStep("Porovnávám s požadavky výzvy...");
          }
          if (analysisProgress >= 55) {
            setCurrentStep("Ověřuji kvalitu fotky...");
          }
          if (analysisProgress >= 65) {
            clearInterval(analysisInterval);
            resolve(undefined);
          }
        }, 80);
      });
      
      // Verification stage
      setUploadStage('verifying');
      setCurrentStep("Finalizuji vyhodnocení...");
      
      // Final progress (65-100%)
      await new Promise(resolve => {
        let verifyProgress = 65;
        const verifyInterval = setInterval(() => {
          verifyProgress += 2;
          setUploadProgress(Math.min(verifyProgress, 100));
          
          if (verifyProgress >= 100) {
            clearInterval(verifyInterval);
            resolve(undefined);
          }
        }, 60);
      });
      
      return await response.json();
    },
    onSuccess: (result) => {
      setUploadStage('complete');
      setAnalysisResult(result);
      setCurrentStep("Úspěšně dokončeno!");
      
      toast({
        title: result.isVerified ? "Fotka přijata! 🎉" : "Fotka zamítnuta",
        description: result.isVerified 
          ? `Skvěle! Vaše fotka splňuje požadavky výzvy.`
          : `AI systém: ${result.explanation || 'Fotka neodpovídá zadání výzvy.'}`,
        variant: result.isVerified ? "default" : "destructive",
      });
      
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/photos'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user/quest-progress'] });
      queryClient.invalidateQueries({ queryKey: ['/api/quest-challenges'] });
      
      // Reset for next upload after delay
      setTimeout(() => {
        setPreviewUrl(null);
        setSelectedFile(null);
        setUploadStage('idle');
        setUploadProgress(0);
        setCurrentStep("");
        setAbortController(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }, 3000);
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
    handleCancelSelection(); // Clean up any ongoing uploads
    onClose();
  };
  
  if (!isOpen || !challengeId) return null;
  
  // Content component that works for both Dialog and Sheet
  const ModalContent = () => (
    <div className="space-y-6">
      {/* Challenge Info Header */}
      {challengeLoading ? (
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded"></div>
          <div className="h-20 bg-gray-200 rounded"></div>
        </div>
      ) : challenge ? (
        <div className="space-y-4">
          {/* Challenge Header */}
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-md ${
              isCompleted 
                ? 'bg-gradient-to-br from-romantic to-love' 
                : isLocked
                  ? 'bg-gradient-to-br from-charcoal/40 to-charcoal/60'
                  : 'bg-gradient-to-br from-romantic to-love'
            }`}>
              {isCompleted ? (
                <CheckCircle className="text-white" size={20} />
              ) : isLocked ? (
                <Lock className="text-white" size={20} />
              ) : (
                (() => {
                  const Icon = getQuestIcon(challenge.title);
                  return <Icon className="text-white" size={20} />;
                })()
              )}
            </div>
            
            <div className="flex-1">
              <h2 className="text-xl font-display font-bold text-charcoal mb-2">
                {challenge.title}
              </h2>
              <p className="text-charcoal/70 mb-3">
                {challenge.description}
              </p>
              
              {/* Status badges */}
              <div className="flex items-center gap-3 text-sm">
                <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                  isCompleted 
                    ? 'bg-romantic/20 text-romantic' 
                    : isLocked
                      ? 'bg-charcoal/20 text-charcoal/60'
                      : 'bg-blue-100 text-blue-800'
                }`}>
                  {isCompleted ? 'Splněno' : isLocked ? 'Uzamčeno' : 'Aktivní'}
                </div>
                
                <div className="flex items-center gap-1 text-romantic font-semibold">
                  <Trophy size={16} />
                  +{challenge.points} bodů
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      
      {/* Tabs for different sections */}
      <Tabs defaultValue="info" className="w-full">
        <TabsList className="grid grid-cols-3 w-full">
          <TabsTrigger value="info" data-testid="tab-info">
            <Info size={16} className="mr-2" />
            Info
          </TabsTrigger>
          <TabsTrigger value="upload" disabled={isLocked || isCompleted} data-testid="tab-upload">
            <Camera size={16} className="mr-2" />
            Nahrát
          </TabsTrigger>
          <TabsTrigger value="result" disabled={!analysisResult} data-testid="tab-result">
            <CheckCircle size={16} className="mr-2" />
            Výsledek
          </TabsTrigger>
        </TabsList>
        
        {/* Info Tab */}
        <TabsContent value="info" className="space-y-4">
          {challenge && (
            <div className="space-y-4">
              {/* Requirements */}
              <div className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-semibold text-blue-900 mb-2">Požadavky na foto:</h4>
                <div className="space-y-2 text-sm text-blue-800">
                  {(challenge.title.includes('Ano') || challenge.title.includes('polibek')) && (
                    <div className="space-y-1">
                      <p><strong>CO:</strong> Okamžik "Ano" nebo první novomanželský polibek</p>
                      <p><strong>KDO:</strong> Novomanželé během obřadu</p>
                      <p><strong>KDY:</strong> Během svatebního obřadu</p>
                      <p><strong>JAK:</strong> Zachyťte emoce a důležité okamžiky</p>
                    </div>
                  )}
                  {(challenge.title.includes('prstýnek') || challenge.title.includes('Výměna') || challenge.title.includes('rukou')) && (
                    <div className="space-y-1">
                      <p><strong>CO:</strong> Detail snubních prstenů nebo rukou</p>
                      <p><strong>KDO:</strong> Ruce novomanželů s prsteny</p>
                      <p><strong>KDY:</strong> Během obřadu nebo kdykoliv</p>
                      <p><strong>JAK:</strong> Ostré detailní foto</p>
                    </div>
                  )}
                  {(challenge.title.includes('tanec') || challenge.title.includes('tančí')) && (
                    <div className="space-y-1">
                      <p><strong>CO:</strong> Tanec na svatbě</p>
                      <p><strong>KDO:</strong> Novomanželé nebo hosté</p>
                      <p><strong>KDY:</strong> Během večerní zábavy</p>
                      <p><strong>JAK:</strong> Zachyťte pohyb a radost</p>
                    </div>
                  )}
                  {!(challenge.title.includes('Ano') || challenge.title.includes('polibek') ||
                     challenge.title.includes('prstýnek') || challenge.title.includes('Výměna') ||
                     challenge.title.includes('rukou') || challenge.title.includes('tanec') ||
                     challenge.title.includes('tančí')) && (
                    <div className="space-y-1">
                      <p><strong>CO:</strong> Fotka odpovídající tématu úkolu</p>
                      <p><strong>KDO:</strong> Podle zadání</p>
                      <p><strong>KDY:</strong> Během svatby</p>
                      <p><strong>JAK:</strong> Buďte kreativní, ale držte se tématu!</p>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Technical requirements */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="font-semibold text-gray-900 mb-2">Technické požadavky:</h4>
                <ul className="text-sm text-gray-700 space-y-1">
                  <li>• Formáty: JPG, JPEG, PNG</li>
                  <li>• Maximální velikost: 5 MB</li>
                  <li>• Doporučené rozlišení: minimálně 1024x768</li>
                  <li>• Foto musí být ostré a dobře osvětlené</li>
                </ul>
              </div>
            </div>
          )}
        </TabsContent>
        
        {/* Upload Tab */}
        <TabsContent value="upload" className="space-y-4">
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
              <p className="text-charcoal/70">Výzva již byla splněna!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* File selection buttons */}
              <div className="space-y-3">
                <Label className="text-base font-medium text-charcoal/80">
                  Vyberte fotku nebo vyfotografujte
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <GlassButton
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={handleCameraCapture}
                    disabled={uploadStage === 'uploading' || uploadStage === 'analyzing' || uploadStage === 'verifying'}
                    className="min-h-[52px] text-base font-medium"
                    data-testid="button-camera-capture"
                  >
                    <Camera size={20} />
                    <span>Vyfotit</span>
                  </GlassButton>
                  <GlassButton
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={handleFilePickerOpen}
                    disabled={uploadStage === 'uploading' || uploadStage === 'analyzing' || uploadStage === 'verifying'}
                    className="min-h-[52px] text-base font-medium"
                    data-testid="button-file-picker"
                  >
                    <Upload size={20} />
                    <span>Vybrat</span>
                  </GlassButton>
                </div>
                <Input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  className="hidden"
                  data-testid="input-file-photo"
                />
              </div>
              
              {/* Photo preview */}
              {selectedFile && previewUrl && (
                <div className="bg-gradient-to-r from-sage/10 to-emerald-50 p-4 rounded-2xl border border-sage/20">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="font-medium text-charcoal">Náhled fotky</h4>
                    <GlassButton
                      variant="outline"
                      size="sm"
                      onClick={handleCancelSelection}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      disabled={uploadStage === 'uploading' || uploadStage === 'analyzing' || uploadStage === 'verifying'}
                      data-testid="button-cancel-selection"
                    >
                      {uploadStage === 'uploading' || uploadStage === 'analyzing' || uploadStage === 'verifying' 
                        ? 'Zrušit nahrávání' 
                        : 'Zrušit'
                      }
                    </GlassButton>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="relative">
                      <img
                        src={previewUrl}
                        alt="Náhled vybrané fotky"
                        className="w-full h-64 object-cover rounded-lg shadow-md"
                        data-testid="img-photo-preview"
                      />
                      <div className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
                        {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <span className="text-lg">📎</span>
                      <div>
                        <p className="font-medium text-charcoal text-sm">{selectedFile.name}</p>
                        <p className="text-xs text-charcoal/60">
                          {selectedFile.type} • {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              {/* Upload button and progress */}
              <GlassButton
                onClick={() => uploadMutation.mutate()}
                disabled={!selectedFile || uploadMutation.isPending}
                variant="primary"
                size="lg"
                className={`w-full min-h-[56px] text-base font-semibold transition-all duration-300 ${
                  selectedFile && uploadStage === 'idle'
                    ? 'animate-pulse ring-4 ring-romantic/30 shadow-lg shadow-romantic/30'
                    : ''
                }`}
                data-testid="button-upload-confirm"
              >
                {uploadStage === 'idle' && (
                  <>
                    <Upload className="w-5 h-5" />
                    <span>Potvrdit a vyhodnotit</span>
                  </>
                )}
                {(uploadStage === 'uploading' || uploadStage === 'analyzing' || uploadStage === 'verifying') && (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Vyhodnocování...</span>
                  </>
                )}
                {uploadStage === 'complete' && (
                  <>
                    <span className="text-lg">✅</span>
                    <span>Hotovo!</span>
                  </>
                )}
                {uploadStage === 'error' && (
                  <>
                    <span className="text-lg">❌</span>
                    <span>Zkusit znovu</span>
                  </>
                )}
              </GlassButton>
              
              {/* Upload progress */}
              {(uploadStage === 'uploading' || uploadStage === 'analyzing' || uploadStage === 'verifying') && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-charcoal/70">{currentStep}</span>
                    <span className="text-romantic font-medium">{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} className="h-2" />
                </div>
              )}
            </div>
          )}
        </TabsContent>
        
        {/* Result Tab */}
        <TabsContent value="result" className="space-y-4">
          {analysisResult && (
            <div className="space-y-4">
              {analysisResult.isVerified ? (
                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <div className="flex items-center gap-3 mb-3">
                    <CheckCircle className="text-green-600" size={24} />
                    <h4 className="font-semibold text-green-900">Fotka přijata! 🎉</h4>
                  </div>
                  <p className="text-green-800 text-sm">
                    Skvěle! Vaše fotka splňuje požadavky výzvy a byla úspěšně přidána do galerie.
                  </p>
                  {analysisResult.confidence && (
                    <p className="text-green-700 text-sm mt-2">
                      AI skóre: {Math.round(analysisResult.confidence * 100)}%
                    </p>
                  )}
                </div>
              ) : (
                <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                  <div className="flex items-center gap-3 mb-3">
                    <AlertCircle className="text-red-600" size={24} />
                    <h4 className="font-semibold text-red-900">Fotka zamítnuta</h4>
                  </div>
                  <p className="text-red-800 text-sm">
                    {analysisResult.explanation || 'Fotka neodpovídá zadání výzvy. Zkuste vyfotografovat něco jiného.'}
                  </p>
                  {analysisResult.confidence && (
                    <p className="text-red-700 text-sm mt-2">
                      AI skóre: {Math.round(analysisResult.confidence * 100)}%
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
  
  // Render appropriate modal type based on screen size
  return isMobile ? (
    <Sheet open={isOpen} onOpenChange={handleClose}>
      <SheetContent 
        side="bottom" 
        className="max-h-[90vh] overflow-y-auto"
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
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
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