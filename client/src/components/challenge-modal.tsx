import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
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
  ArrowLeft,
  RefreshCw,
  ImageIcon,
  Clock,
  Award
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

  const fileInputRef = useRef<HTMLInputElement>(null);

  // State for fetched data
  const [challenge, setChallenge] = useState<QuestChallenge | null>(null);
  const [userProgress, setUserProgress] = useState<QuestProgressData[]>([]);
  const [challengeLoading, setChallengeLoading] = useState(true);
  const [progressLoading, setProgressLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  // Get photos for this challenge (hook must be called before any conditional returns)
  const { data: challengePhotos = [], isLoading: photosLoading } = useQuery<any[]>({
    queryKey: [`/api/photos/quest/${challengeId}`],
    enabled: !!challengeId && isOpen,
  });

  // Direct fetch similar to PhotoQuest component
  useEffect(() => {
    const fetchChallengeData = async () => {
      if (!challengeId || !isOpen) {
        setChallengeLoading(false);
        return;
      }

      try {
        setChallengeLoading(true);
        setError(null);
        const token = localStorage.getItem('auth_token');
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };

        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        // Use the same endpoint strategy as PhotoQuest
        const endpoint = user ? '/api/quest-challenges/all-with-status' : '/api/quest-challenges';
        const response = await fetch(endpoint, {
          headers,
          credentials: 'include',
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        const foundChallenge = data.find((c: any) => c.id === challengeId);
        setChallenge(foundChallenge || null);
        setError(null);
      } catch (err) {
        setError(err);
        setChallenge(null);
      } finally {
        setChallengeLoading(false);
      }
    };

    fetchChallengeData();
  }, [challengeId, isOpen, user]); // Re-fetch if user status changes

  // Fetch user progress directly
  useEffect(() => {
    const fetchUserProgress = async () => {
      if (!challengeId || !user || !isOpen) {
        setProgressLoading(false);
        setUserProgress([]);
        return;
      }

      try {
        setProgressLoading(true);
        const token = localStorage.getItem('auth_token');
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };

        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch('/api/user/quest-progress', {
          headers,
          credentials: 'include',
        });

        if (response.ok) {
          const allProgress = await response.json();
          const challengeProgress = allProgress.filter((p: QuestProgressData) => p.questId === challengeId);
          setUserProgress(challengeProgress);
        } else {
          setUserProgress([]);
        }
      } catch (err) {
        console.error('Failed to fetch user progress:', err);
        setUserProgress([]);
      } finally {
        setProgressLoading(false);
      }
    };

    fetchUserProgress();
  }, [challengeId, user, isOpen]);

  const isCompleted = Array.isArray(userProgress) && userProgress.some((p: QuestProgressData) => 
    p.questId === challengeId && p.isCompleted
  );
  // For authenticated users, use isUnlocked from all-with-status endpoint
  // For non-authenticated users, assume challenges are unlocked (they can see the modal but can't upload)
  const isLocked = user && challenge ? !(challenge as any).isUnlocked : false;

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen && challengeId) {
      resetUploadState();
    }
  }, [isOpen, challengeId]);

  // Cleanup preview URL when modal closes or component unmounts
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const resetUploadState = () => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setUploadStage('idle');
    setUploadProgress(0);
    setCurrentStep('');
    setAnalysisResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Funkce pro vytvoření náhledu
  const createPreviewUrl = (file: File) => {
    console.log('🖼️ Creating preview for file:', file.name, file.size, file.type);
    if (previewUrl) {
      console.log('🗑️ Revoking existing preview URL:', previewUrl);
      URL.revokeObjectURL(previewUrl);
    }
    const newPreviewUrl = URL.createObjectURL(file);
    console.log('✅ Created new preview URL:', newPreviewUrl);
    setPreviewUrl(newPreviewUrl);
  };

  // Handle file selection
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
      if (!allowedTypes.includes(file.type.toLowerCase())) {
        toast({
          title: "Neplatný typ souboru",
          description: "Povolené formáty: JPG, JPEG, PNG",
          variant: "destructive",
        });
        return;
      }

      // Validate file size (5MB limit, adjusted from original 10MB)
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (file.size > maxSize) {
        toast({
          title: "Soubor je příliš velký",
          description: `Maximální velikost: 5MB. Váš soubor: ${(file.size / (1024 * 1024)).toFixed(1)}MB`,
          variant: "destructive",
        });
        return;
      }

      setSelectedFile(file);
      createPreviewUrl(file);
    }
  };

  // Handle camera/gallery actions
  const handleCameraCapture = () => {
    if (fileInputRef.current) {
      fileInputRef.current.setAttribute('capture', 'environment');
      fileInputRef.current.click();
    }
  };

  const handleGallerySelect = () => {
    if (fileInputRef.current) {
      fileInputRef.current.removeAttribute('capture');
      fileInputRef.current.click();
    }
  };

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error('Nebyl vybrán žádný soubor');

      setUploadStage('uploading');
      setUploadProgress(0);
      setCurrentStep("Připravuji nahrávání...");

      const formData = new FormData();
      formData.append('photo', selectedFile);
      if (challenge?.id) {
        formData.append('questId', challenge.id);
      }

      // Progress simulation for upload
      const uploadInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev < 40) return prev + 2;
          return prev;
        });
      }, 100);

      try {
        const token = localStorage.getItem('auth_token');
        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        setCurrentStep("Nahrávám fotku...");
        const response = await fetch('/api/photos/upload', {
          method: 'POST',
          headers,
          body: formData,
          credentials: 'include',
        });

        clearInterval(uploadInterval);
        setUploadProgress(50);
        setUploadStage('analyzing');
        setCurrentStep("AI analyzuje fotku...");

        if (!response.ok) {
          const error = await response.json().catch(() => ({ 
            message: `HTTP ${response.status}: ${response.statusText}` 
          }));
          throw new Error(error.message || 'Nahrávání selhalo');
        }

        // Analysis progress simulation
        const analysisInterval = setInterval(() => {
          setUploadProgress(prev => {
            if (prev < 90) return prev + 3;
            return prev;
          });
        }, 150);

        setTimeout(() => {
          setCurrentStep("Vyhodnocuji shodu s požadavky...");
        }, 1000);

        setTimeout(() => {
          clearInterval(analysisInterval);
          setUploadProgress(100);
          setCurrentStep("Dokončuji vyhodnocení...");
        }, 2000);

        return await response.json();
      } catch (error) {
        clearInterval(uploadInterval);
        throw error;
      }
    },
    onSuccess: (result) => {
      setUploadStage('complete');
      setAnalysisResult(result);
      setCurrentStep("Hotovo!");

      toast({
        title: result.isVerified ? "Fotka přijata! 🎉" : "Fotka nepřijata",
        description: result.isVerified 
          ? "Skvěle! Vaše fotka splňuje požadavky výzvy."
          : result.explanation || 'Fotka neodpovídá zadání výzvy.',
        variant: result.isVerified ? "default" : "destructive",
      });

      // Refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/photos'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user/quest-progress'] });
      queryClient.invalidateQueries({ queryKey: ['/api/quest-challenges'] });
      queryClient.invalidateQueries({ queryKey: ['/api/quest-challenges/all-with-status'] });

      // Re-fetch challenge data to get updated status
      setTimeout(() => {
        if (challengeId && isOpen) {
          const fetchUpdatedData = async () => {
            try {
              const token = localStorage.getItem('auth_token');
              const headers: Record<string, string> = { 'Content-Type': 'application/json' };
              if (token) headers.Authorization = `Bearer ${token}`;

              const endpoint = user ? '/api/quest-challenges/all-with-status' : '/api/quest-challenges';
              const response = await fetch(endpoint, { headers, credentials: 'include' });
              if (response.ok) {
                const data = await response.json();
                const foundChallenge = data.find((c: any) => c.id === challengeId);
                if (foundChallenge) setChallenge(foundChallenge);
              }
            } catch (err) {
              console.error('Failed to refresh challenge data:', err);
            }
          };
          fetchUpdatedData();
        }
      }, 1000);
    },
    onError: (error: Error) => {
      setUploadStage('error');
      toast({
        title: "Chyba při nahrávání",
        description: error.message || "Něco se pokazilo. Zkuste to znovu.",
        variant: "destructive",
      });
    }
  });

  // Get challenge icon
  const getQuestIcon = (title: string = '') => {
    if (title.includes('Ano') || title.includes('polibek')) return Camera;
    if (title.includes('prstýnek')) return Trophy;
    if (title.includes('tanec')) return Users;
    if (title.includes('hostů') || title.includes('Skupin')) return Users;
    return Camera;
  };

  // Close modal handler
  const handleClose = () => {
    resetUploadState();
    onClose();
  };

  // Render loading state
  if (challengeLoading || progressLoading) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Načítání výzvy</DialogTitle>
            <DialogDescription>Prosím čekejte, načítáme data výzvy.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center p-8">
            <div className="w-8 h-8 border-4 border-romantic/20 border-t-romantic rounded-full animate-spin"></div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Render error state
  if (error && !challengeLoading) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Chyba při načítání</DialogTitle>
            <DialogDescription>Nepodařilo se načíst data výzvy.</DialogDescription>
          </DialogHeader>
          <div className="text-center py-8">
            <AlertCircle className="mx-auto text-red-500 mb-4" size={48} />
            <h3 className="text-lg font-semibold text-charcoal mb-2">Něco se pokazilo</h3>
            <p className="text-charcoal/70 mb-4">{error?.message || 'Chyba při načítání výzvy'}</p>
            <GlassButton 
              onClick={() => window.location.reload()}
              className="bg-blue-500 hover:bg-blue-600 text-white"
              data-testid="button-retry"
            >
              <RefreshCw size={16} className="mr-2" />
              Zkusit znovu
            </GlassButton>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Get user's uploaded photos for preview
  const userPhotos = challengePhotos.filter((photo: any) => 
    photo.uploaderName === user?.email && photo.isVerified
  );

  if (!isOpen || !challengeId) return null;

  if (!challenge && !challengeLoading) {
    return null;
  }

  // Main content component
  const MainContent = () => (
    <div className="space-y-6">
      {/* Challenge Header */}
      <div className="flex items-start gap-4 pb-6 border-b border-gray-100">
        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg ${
          isCompleted 
            ? 'bg-gradient-to-br from-emerald-500 to-emerald-600' 
            : isLocked
              ? 'bg-gradient-to-br from-gray-400 to-gray-500'
              : 'bg-gradient-to-br from-romantic to-love'
        }`}>
          {isCompleted ? (
            <CheckCircle className="text-white" size={24} />
          ) : isLocked ? (
            <Lock className="text-white" size={24} />
          ) : (
            (() => {
              const Icon = getQuestIcon(challenge?.title);
              return <Icon className="text-white" size={24} />;
            })()
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h2 className="text-xl md:text-2xl font-display font-bold text-charcoal mb-2 line-clamp-2">
            {challenge?.title || 'Načítání...'}
          </h2>
          <p className="text-charcoal/70 text-sm md:text-base mb-3 line-clamp-3">
            {challenge?.description || 'Načítání popisu...'}
          </p>

          <div className="flex items-center gap-3 flex-wrap">
            <div className={`px-3 py-1 rounded-full text-xs font-medium ${
              isCompleted 
                ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' 
                : isLocked
                  ? 'bg-gray-100 text-gray-600 border border-gray-200'
                  : 'bg-blue-100 text-blue-700 border border-blue-200'
            }`}>
              {isCompleted ? '✅ Splněno' : isLocked ? '🔒 Uzamčeno' : '🎯 Odemčeno'}
            </div>

            <div className="flex items-center gap-1 text-romantic font-semibold text-sm">
              <Award size={16} />
              <span>+{challenge?.points || 0} bodů</span>
            </div>
          </div>
        </div>
      </div>

      {/* Requirements Section */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-4 md:p-6 rounded-2xl border border-blue-200">
        <div className="flex items-center gap-2 mb-4">
          <Info className="text-blue-600" size={20} />
          <h4 className="font-semibold text-blue-900">Co potřebujeme na fotce</h4>
        </div>
        <div className="space-y-2 text-sm text-blue-800">
          {(challenge?.title || '').includes('Ano') || (challenge?.title || '').includes('polibek') ? (
            <>
              <p><strong>📸 Zachyťte:</strong> Okamžik "Ano" nebo první novomanželský polibek</p>
              <p><strong>👰🤵 Kdo:</strong> Novomanželé během svatebního obřadu</p>
              <p><strong>💡 Tip:</strong> Soustřeďte se na emoce a důležité okamžiky</p>
            </>
          ) : (challenge?.title || '').includes('prstýnek') || (challenge?.title || '').includes('ruce') ? (
            <>
              <p><strong>📸 Zachyťte:</strong> Detail snubních prstenů nebo rukou s prsteny</p>
              <p><strong>👐 Focus:</strong> Ruce novomanželů s viditelnými prsteny</p>
              <p><strong>💡 Tip:</strong> Fotka musí být ostrá a detailní</p>
            </>
          ) : (challenge?.title || '').includes('tanec') ? (
            <>
              <p><strong>📸 Zachyťte:</strong> Tanec na svatbě</p>
              <p><strong>💃🕺 Kdo:</strong> Novomanželé nebo svatební hosté při tanci</p>
              <p><strong>💡 Tip:</strong> Zachyťte pohyb a radost z tance</p>
            </>
          ) : (
            <>
              <p><strong>📸 Zachyťte:</strong> Fotku odpovídající tématu úkolu</p>
              <p><strong>💡 Tip:</strong> Buďte kreativní, ale držte se tématu výzvy!</p>
            </>
          )}
        </div>
      </div>

      {/* Content based on state */}
      {!user ? (
        <div className="text-center py-8">
          <AlertCircle className="mx-auto text-amber-500 mb-4" size={48} />
          <h3 className="text-lg font-semibold text-charcoal mb-2">Přihlášení potřeba</h3>
          <p className="text-charcoal/70">Pro nahrání fotky se musíte nejdříve přihlásit</p>
        </div>
      ) : isLocked ? (
        <div className="text-center py-8">
          <Lock className="mx-auto text-gray-500 mb-4" size={48} />
          <h3 className="text-lg font-semibold text-charcoal mb-2">Výzva uzamčena</h3>
          <p className="text-charcoal/70">Tato výzva zatím není dostupná</p>
        </div>
      ) : isCompleted ? (
        <div className="text-center py-8">
          <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="text-white" size={32} />
          </div>
          <h3 className="text-lg font-semibold text-emerald-700 mb-2">Výzva splněna! 🎉</h3>
          <p className="text-charcoal/70">Gratulujeme k úspěšnému dokončení této výzvy</p>
        </div>
      ) : uploadStage === 'complete' && analysisResult ? (
        /* Result View */
        <div className="space-y-4">
          {analysisResult.isVerified ? (
            <div className="bg-gradient-to-br from-emerald-50 to-green-100 p-6 rounded-2xl border border-emerald-200 text-center">
              <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="text-white" size={32} />
              </div>
              <h3 className="text-xl font-display font-bold text-emerald-900 mb-2">
                Skvěle! Fotka přijata! 🎉
              </h3>
              <p className="text-emerald-800 mb-4">
                Vaše fotka splňuje požadavky výzvy a byla přidána do galerie.
              </p>
              {analysisResult.confidence && (
                <p className="text-emerald-700 text-sm mb-4">
                  AI hodnocení: {Math.round(analysisResult.confidence * 100)}%
                </p>
              )}
              <div className="flex items-center justify-center gap-2 bg-emerald-200 text-emerald-800 px-4 py-2 rounded-full">
                <Star className="text-amber-500" size={20} fill="currentColor" />
                <span className="font-semibold">+{challenge?.points || 0} bodů získáno!</span>
              </div>
            </div>
          ) : (
            <div className="bg-gradient-to-br from-red-50 to-pink-100 p-6 rounded-2xl border border-red-200 text-center">
              <div className="w-16 h-16 bg-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="text-white" size={32} />
              </div>
              <h3 className="text-xl font-display font-bold text-red-900 mb-2">
                Fotka nepřijata
              </h3>
              <p className="text-red-800 mb-4">
                {analysisResult.explanation || 'Fotka bohužel neodpovídá zadání výzvy.'}
              </p>
              {analysisResult.confidence && (
                <p className="text-red-700 text-sm">
                  AI hodnocení: {Math.round(analysisResult.confidence * 100)}%
                </p>
              )}
            </div>
          )}

          <div className="flex gap-3">
            {!analysisResult.isVerified && (
              <GlassButton
                onClick={resetUploadState}
                variant="primary"
                size="lg"
                className="flex-1"
              >
                <Camera size={20} />
                <span>Zkusit znovu</span>
              </GlassButton>
            )}
            <GlassButton
              onClick={handleClose}
              variant={analysisResult.isVerified ? "primary" : "outline"}
              size="lg"
              className="flex-1"
            >
              <span>Zavřít</span>
            </GlassButton>
          </div>
        </div>
      ) : selectedFile && previewUrl ? (
        /* Photo Preview & Upload */
        <div className="space-y-4">
          <div className="relative">
            <img
              src={previewUrl}
              alt="Náhled fotky"
              className="w-full h-64 md:h-80 object-cover rounded-2xl shadow-lg"
            />
            <div className="absolute top-3 right-3 bg-black/70 text-white text-xs px-2 py-1 rounded-lg">
              {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-sm p-4 rounded-xl border border-gray-200">
            <div className="flex items-center gap-3">
              <ImageIcon className="text-gray-500" size={20} />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-charcoal truncate">{selectedFile.name}</p>
                <p className="text-sm text-charcoal/60">
                  {selectedFile.type} • {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                </p>
              </div>
            </div>
          </div>

          {/* Upload Progress */}
          {(uploadStage === 'uploading' || uploadStage === 'analyzing') && (
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-200">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-sm font-medium text-blue-900">{currentStep}</span>
                </div>
                <span className="text-sm font-semibold text-blue-700">{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} className="h-2" />
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <GlassButton
              onClick={() => uploadMutation.mutate()}
              disabled={uploadStage === 'uploading' || uploadStage === 'analyzing'}
              variant="primary"
              size="lg"
              className="flex-1"
            >
              {uploadStage === 'idle' && (
                <>
                  <Upload size={20} />
                  <span>Nahrát a vyhodnotit</span>
                </>
              )}
              {(uploadStage === 'uploading' || uploadStage === 'analyzing') && (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Zpracovávám...</span>
                </>
              )}
              {uploadStage === 'error' && (
                <>
                  <RefreshCw size={20} />
                  <span>Zkusit znovu</span>
                </>
              )}
            </GlassButton>

            <GlassButton
              onClick={resetUploadState}
              variant="outline"
              size="lg"
              disabled={uploadStage === 'uploading' || uploadStage === 'analyzing'}
            >
              <X size={20} />
            </GlassButton>
          </div>
        </div>
      ) : (
        /* Initial Action Buttons */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <GlassButton
              onClick={handleCameraCapture}
              variant="primary"
              size="lg"
              className="h-16 text-base font-semibold"
            >
              <Camera size={24} />
              <span>Vyfotit teď</span>
            </GlassButton>
            <GlassButton
              onClick={handleGallerySelect}
              variant="outline"
              size="lg"
              className="h-16 text-base font-semibold"
            >
              <ImageIcon size={24} />
              <span>Z galerie</span>
            </GlassButton>
          </div>

          <div className="bg-gray-50 p-4 rounded-xl text-center">
            <p className="text-sm text-gray-600">
              📱 Formáty: JPG, PNG • Max: 5 MB
            </p>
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
      />
    </div>
  );

  // Render appropriate modal type
  return isMobile ? (
    <Sheet open={isOpen} onOpenChange={handleClose}>
      <SheetContent side="bottom" className="max-h-[95vh] overflow-y-auto p-6">
        <SheetHeader className="mb-6">
          <SheetTitle className="text-left">Fotografická výzva</SheetTitle>
          <SheetDescription className="text-left">
            {challenge ? `Splňte výzvu: ${challenge.title}` : 'Nahrání a vyhodnocení fotografie'}
          </SheetDescription>
        </SheetHeader>
        <MainContent />
      </SheetContent>
    </Sheet>
  ) : (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto bg-white/95 backdrop-blur-lg border-romantic/20">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display font-bold text-charcoal flex items-center gap-3">
              <Camera className="text-romantic" size={24} />
              {challenge?.title || 'Načítání...'}
            </DialogTitle>
            <DialogDescription className="text-charcoal/70 text-base">
              {challenge?.description || 'Načítání popisu...'}
            </DialogDescription>
          </DialogHeader>
        <MainContent />
      </DialogContent>
    </Dialog>
  );
}