import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Camera, Trophy, Users, Crown, CheckCircle, Lock, Star, MapPin, Heart, Gift, Music } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useLocation } from "wouter";
import GlassButton from "@/components/ui/glass-button";
import ChallengeModal from "@/components/challenge-modal";
import OptimizedImage from "@/components/ui/optimized-image";
import type { QuestChallenge } from "@shared/schema";

// Helper function to get display name from email
const getDisplayName = (email: string) => {
  // Extract first part of email as fallback display name
  return email.split('@')[0];
};

// Import wedding photos for decoration
import landscapePhoto from "../assets/IMG-20240620-WA0008.jpg";
import coupleEventPhoto from "../assets/IMG-20250707-WA0006.jpg";
import flowerArchPhoto from "../assets/IMG-20250707-WA0007.jpg";
import familyPhoto from "../assets/IMG-20250707-WA0010.jpg";
import portraitPhoto from "../assets/IMG-20250414-WA0019.jpg";

// Define components with proper props
const InfoCard = ({ type, title, content }: { type: 'tip' | 'info' | 'success'; title: string; content: string }) => {
  const colorMap = {
    tip: { bg: 'from-blue-100 to-blue-200', text: 'text-blue-800', icon: '💡' },
    info: { bg: 'from-purple-100 to-purple-200', text: 'text-purple-800', icon: '🤖' },
    success: { bg: 'from-green-100 to-green-200', text: 'text-green-800', icon: '🏆' },
  };
  const { bg, text, icon } = colorMap[type];

  return (
    <div className={`bg-gradient-to-br ${bg} p-6 rounded-2xl border border-white/30 shadow-lg flex items-start gap-4`}>
      <span className="text-2xl">{icon}</span>
      <div>
        <h4 className={`font-semibold text-lg mb-2 ${text}`}>{title}</h4>
        <p className="text-charcoal/70 text-sm leading-relaxed">{content}</p>
      </div>
    </div>
  );
};

// Points display component with proper props
const PointsBadge = ({ points, className = "" }: { points: number; className?: string }) => (
  <div className={`text-center ${className}`}>
    <div className="flex items-center gap-2 bg-gold/20 px-3 py-2 rounded-full">
      <Star className="text-gold" size={16} fill="currentColor" />
      <span className="text-lg font-bold text-gold">+{points}</span>
    </div>
    <div className="text-xs text-charcoal/60 mt-1">bodů získáno</div>
  </div>
);

// Challenge photo preview component with proper props
const ChallengePhotoPreview = ({ photo, className = "" }: { photo: UserPhoto; className?: string }) => (
  <div className={`w-16 h-16 rounded-xl overflow-hidden shadow-lg border-2 border-emerald-200 ${className}`}>
    <OptimizedImage
      src={`/uploads/${photo.filename}`}
      alt="Nahraná fotka"
      className="w-full h-full object-cover"
    />
  </div>
);

// Challenge status badge component with proper props
const ChallengeStatusBadge = ({ status, isLocked = false }: { status: 'completed' | 'available' | 'locked'; isLocked?: boolean }) => {
  if (status === 'completed') {
    return (
      <div className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm font-medium border border-green-200">
        ✓ Splněno
      </div>
    );
  }
  
  if (status === 'locked' || isLocked) {
    return (
      <div className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-sm font-medium border border-gray-200">
        🔒 Zamčeno
      </div>
    );
  }
  
  return (
    <div className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-sm font-medium border border-blue-200">
      Odemčeno
    </div>
  );
};

interface QuestProgressData {
  questId: string;
  participantName: string;
  photosUploaded: number;
  isCompleted: boolean;
}

interface LeaderboardEntry {
  participantName: string;
  completedQuests: number;
  totalPoints: number;
}

interface UserPhoto {
  id: string;
  filename: string;
  originalName: string;
  uploaderName: string;
  questId: string | null;
  createdAt: string;
  isVerified: boolean;
  analysisResult?: {
    isValid: boolean;
    confidence: number;
    explanation: string;
  };
}

export default function PhotoQuest() {
  const [location, setLocation] = useLocation();
  const [challenges, setChallenges] = useState<QuestChallenge[]>([]);
  const [challengesLoading, setChallengesLoading] = useState(true);
  const [userProgress, setUserProgress] = useState<QuestProgressData[]>([]);
  const [progressLoading, setProgressLoading] = useState(true);
  const [completedChallengePhotos, setCompletedChallengePhotos] = useState<Map<string, UserPhoto>>(new Map());
  const [photosLoading, setPhotosLoading] = useState(true);
  const [error, setError] = useState<any>(null);

  // Modal state management
  const [selectedChallengeId, setSelectedChallengeId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Mock user state for conditional fetching - replace with actual auth context
  const user = localStorage.getItem('auth_token'); // Simplified check

  // Handle URL routing for deep links to challenges
  useEffect(() => {
    const challengeMatch = location.match(/^\/challenge\/(.+)$/);
    if (challengeMatch) {
      const challengeId = challengeMatch[1];
      setSelectedChallengeId(challengeId);
      setIsModalOpen(true);
    }
  }, [location]);

  // Direct fetch to bypass TanStack Query issues
  useEffect(() => {
    const fetchChallenges = async () => {
      try {
        setChallengesLoading(true);
        const token = localStorage.getItem('auth_token');
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };

        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(user ? '/api/quest-challenges/all-with-status' : '/api/quest-challenges', {
          headers,
          credentials: 'include',
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        setChallenges(data || []);
        setError(null);
      } catch (err) {
        setError(err);
        setChallenges([]);
      } finally {
        setChallengesLoading(false);
      }
    };

    fetchChallenges();
  }, [user]); // Re-fetch if user status changes

  // Fetch user progress
  useEffect(() => {
    const fetchUserProgress = async () => {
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
          const data = await response.json();
          setUserProgress(data || []);
        }
      } catch (err) {
        console.error('Failed to fetch user progress:', err);
      } finally {
        setProgressLoading(false);
      }
    };

    fetchUserProgress();
  }, []);

  // Fetch photos for completed challenges
  useEffect(() => {
    const fetchCompletedChallengePhotos = async () => {
      if (!user || userProgress.length === 0) {
        setPhotosLoading(false);
        return;
      }

      try {
        setPhotosLoading(true);
        const token = localStorage.getItem('auth_token');
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };

        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const completedQuests = userProgress.filter(progress => progress.isCompleted);
        const photoMap = new Map<string, UserPhoto>();

        // Fetch photos for each completed quest
        for (const quest of completedQuests) {
          try {
            const response = await fetch(`/api/photos/quest/${quest.questId}`, {
              headers,
              credentials: 'include',
            });

            if (response.ok) {
              const questPhotos = await response.json();
              // Find the user's photo (first verified photo from this user for this quest)
              const userPhoto = questPhotos.find((photo: UserPhoto) => 
                photo.uploaderName === quest.participantName && photo.isVerified
              );

              if (userPhoto) {
                photoMap.set(quest.questId, userPhoto);
              }
            }
          } catch (err) {
            console.error(`Failed to fetch photos for quest ${quest.questId}:`, err);
          }
        }

        setCompletedChallengePhotos(photoMap);
      } catch (err) {
        console.error('Failed to fetch completed challenge photos:', err);
      } finally {
        setPhotosLoading(false);
      }
    };

    fetchCompletedChallengePhotos();
  }, [user, userProgress]);

  const { data: leaderboard = [], isLoading: leaderboardLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/quest-leaderboard"],
  });

  const getQuestIcon = (title: string) => {
    if (title.includes('Ano') || title.includes('polibek')) return Heart;
    if (title.includes('prstýnek')) return Gift;
    if (title.includes('tanec')) return Music;
    if (title.includes('hostů') || title.includes('Skupin')) return Users;
    if (title.includes('místo') || title.includes('venue')) return MapPin;
    return Camera;
  };

  // Helper function to check if quest is completed
  const isQuestCompleted = (questId: string) => {
    return userProgress.some(progress => progress.questId === questId && progress.isCompleted);
  };

  // Helper function to handle quest click
  const handleQuestClick = (questId: string, isUnlocked: boolean) => {
    if (isUnlocked) {
      // Prevent any URL changes when opening modal
      setSelectedChallengeId(questId);
      setIsModalOpen(true);
    }
  };

  // Handle modal close
  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedChallengeId(null);
  };

  if (challengesLoading || progressLoading || photosLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-cream via-blush to-romantic/10 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-romantic/20 border-t-romantic rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-charcoal/60 text-lg">Načítám fotografické výzvy...</p>
        </div>
      </div>
    );
  }

  // Separate challenges into categories
  const completedChallenges = challenges.filter(challenge => isQuestCompleted(challenge.id));
  const availableChallenges = challenges.filter(challenge => 
    !isQuestCompleted(challenge.id) && (challenge as any).isUnlocked === true
  );
  const lockedChallenges = challenges.filter(challenge => 
    !isQuestCompleted(challenge.id) && (challenge as any).isUnlocked === false
  );

  const completionRate = challenges.length > 0 ? (completedChallenges.length / challenges.length) * 100 : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-cream via-blush to-romantic/10">
      {/* Modern Hero Header */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-romantic/5 to-love/5"></div>
        <div className="relative px-4 sm:px-8 pt-20 pb-12">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-8">
              {/* Icon with modern styling */}
              <div className="w-24 h-24 bg-gradient-to-br from-romantic via-love to-gold rounded-3xl shadow-2xl flex items-center justify-center mx-auto mb-6 relative">
                <Camera className="text-white drop-shadow-lg" size={36} />
                <div className="absolute -top-2 -right-2 w-8 h-8 bg-gold rounded-full flex items-center justify-center">
                  <span className="text-white text-sm font-bold">{completedChallenges.length}</span>
                </div>
              </div>

              {/* Title with better typography */}
              <h1 className="text-5xl md:text-7xl font-display font-bold bg-gradient-to-r from-romantic via-love to-gold bg-clip-text text-transparent mb-4 tracking-tight">
                Photo Quest
              </h1>
              <p className="text-charcoal/70 text-xl mb-8 max-w-2xl mx-auto leading-relaxed">
                Zachyťte nezapomenutelné okamžiky naší svatby a sbírejte body za splněné fotografické výzvy
              </p>

              {/* Progress Overview */}
              <div className="bg-white/60 backdrop-blur-sm rounded-2xl p-6 max-w-2xl mx-auto border border-white/30 shadow-lg" data-testid="progress-overview">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-charcoal font-medium">Celkový pokrok</span>
                  <span className="text-romantic font-bold">{Math.round(completionRate)}%</span>
                </div>
                <Progress value={completionRate} className="h-3 mb-4" data-testid="progress-bar" />
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div data-testid="stat-completed">
                    <div className="text-2xl font-bold text-romantic">{completedChallenges.length}</div>
                    <div className="text-xs text-charcoal/60">Splněno</div>
                  </div>
                  <div data-testid="stat-available">
                    <div className="text-2xl font-bold text-love">{availableChallenges.length}</div>
                    <div className="text-xs text-charcoal/60">Dostupné</div>
                  </div>
                  <div data-testid="stat-locked">
                    <div className="text-2xl font-bold text-charcoal/50">{lockedChallenges.length}</div>
                    <div className="text-xs text-charcoal/60">Uzamčené</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="px-4 sm:px-8 pb-12 max-w-6xl mx-auto">

        {/* Available Challenges Section */}
        {availableChallenges.length > 0 && (
          <div className="mb-12">
            <h2 className="text-3xl font-display font-bold text-charcoal mb-8 flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-romantic to-love rounded-xl flex items-center justify-center">
                <Camera className="text-white" size={20} />
              </div>
              Odemčené výzvy
            </h2>

            <div className="grid gap-4 sm:gap-6">
          {challenges.map((challenge, index) => {
            // Use backend-provided flags when available, or compute using same logic as backend
            const backendIsLocked = (challenge as any).isLocked;
            const backendIsUnlocked = (challenge as any).isUnlocked;
            
            let isLocked = false;
            if (user && backendIsLocked !== undefined) {
              // For authenticated users, trust backend-provided lock status
              isLocked = Boolean(backendIsLocked);
            } else if (user && backendIsUnlocked !== undefined) {
              // Fallback to using isUnlocked flag
              isLocked = !Boolean(backendIsUnlocked);
            } else {
              // For non-authenticated users or missing flags, compute using same logic as backend
              const isUnlocked = (challenge.unlockOrder <= 10) || 
                               (!!challenge.unlockDate && Date.now() >= new Date(challenge.unlockDate).getTime());
              isLocked = !isUnlocked;
            }
            
            const isCompleted = (challenge as any).userProgress?.isCompleted || false;
            const userPhotos = completedChallengePhotos.get(challenge.id) ? [completedChallengePhotos.get(challenge.id)!] : [];

            return (
              <div
                key={challenge.id}
                className={`group relative overflow-hidden rounded-2xl transition-all duration-300 ${
                  isLocked 
                    ? 'bg-gray-100/80 backdrop-blur-sm border border-gray-200' 
                    : isCompleted
                    ? 'bg-green-50/90 backdrop-blur-md border border-green-200'
                    : 'bg-white/90 backdrop-blur-md border border-white/40 hover:shadow-lg'
                }`}
              >
                <div className="p-4 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-4 flex-1">
                      {/* Icon with points badge */}
                      <div className="relative flex-shrink-0">
                        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-md ${
                          isLocked 
                            ? 'bg-gray-300' 
                            : isCompleted 
                            ? 'bg-gradient-to-br from-green-400 to-green-600'
                            : 'bg-gradient-to-br from-pink-400 to-pink-600'
                        }`}>
                          {isCompleted ? (
                            <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center">
                              <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            </div>
                          ) : (
                            <Camera className="text-white" size={20} />
                          )}
                        </div>
                        {challenge.points && (
                          <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-yellow-500 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-sm">
                            +{challenge.points}
                          </div>
                        )}
                      </div>

                      {/* Title and description */}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-1 line-clamp-1">
                          {challenge.title}
                        </h3>
                        <p className="text-sm text-gray-600 line-clamp-2">
                          {challenge.description}
                        </p>
                      </div>
                    </div>

                    {/* Status badge */}
                    <div className="flex-shrink-0 ml-4">
                      <ChallengeStatusBadge 
                        status={isCompleted ? 'completed' : isLocked ? 'locked' : 'available'} 
                        isLocked={Boolean(isLocked)}
                      />
                    </div>
                  </div>

                  {/* Photo preview for completed challenges */}
                  {isCompleted && userPhotos.length > 0 && (
                    <div className="mb-4 relative">
                      <div className="flex items-center justify-between">
                        <div className="flex space-x-2">
                          {userPhotos.slice(0, 3).map((photo, photoIndex) => (
                            <div key={photo.id} className="relative">
                              <OptimizedImage
                                src={`/uploads/${photo.filename}`}
                                alt={`Photo for ${challenge.title}`}
                                className="w-12 h-12 rounded-lg object-cover border-2 border-white shadow-sm"
                              />
                            </div>
                          ))}
                          {userPhotos.length > 3 && (
                            <div className="w-12 h-12 rounded-lg bg-gray-100 border-2 border-white shadow-sm flex items-center justify-center">
                              <span className="text-xs font-semibold text-gray-600">+{userPhotos.length - 3}</span>
                            </div>
                          )}
                        </div>

                        {/* Points earned indicator */}
                        <div className="flex items-center space-x-2">
                          <div className="bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full text-xs font-medium border border-yellow-200">
                            +{challenge.points || 10} bodů získáno
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Action button */}
                  {!isLocked && (
                    <div className="flex justify-end">
                      <GlassButton
                        onClick={() => handleQuestClick(challenge.id, !isLocked)}
                        variant={isCompleted ? "outline" : "primary"}
                        size="sm"
                        className="text-sm"
                      >
                        <Camera size={14} />
                        {isCompleted ? 'Zobrazit fotky' : 'Začít výzvu'}
                      </GlassButton>
                    </div>
                  )}
                </div>

                {/* Hover effect */}
                {!isLocked && (
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-transparent via-white/5 to-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none" />
                )}
              </div>
            );
          })}
        </div>
          </div>
        )}

        {/* Completed Challenges Section */}
        {completedChallenges.length > 0 && (
          <div className="mb-12">
            <h2 className="text-3xl font-display font-bold text-charcoal mb-8 flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-gold to-romantic rounded-xl flex items-center justify-center">
                <CheckCircle className="text-white" size={20} />
              </div>
              Splněné výzvy
            </h2>

            <div className="grid gap-4 sm:gap-6">
              {completedChallenges.map((challenge, index) => {
                const Icon = getQuestIcon(challenge.title);
                const completedPhoto = completedChallengePhotos.get(challenge.id);

                return (
                  <Card
                    key={challenge.id}
                    className="group bg-gradient-to-r from-green-50 to-emerald-50 hover:from-green-100 hover:to-emerald-100 hover:shadow-xl transition-all duration-300 cursor-pointer border border-green-200 shadow-lg overflow-hidden"
                    onClick={() => handleQuestClick(challenge.id, true)}
                    data-testid={`completed-challenge-${challenge.id}`}
                  >
                    <CardContent className="p-6">
                      <div className="flex items-center gap-6">
                        {/* Success Icon */}
                        <div className="relative">
                          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shadow-lg">
                            <CheckCircle className="text-white" size={24} />
                          </div>
                          <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-gold rounded-full flex items-center justify-center shadow-md">
                            <Star className="text-white" size={12} fill="currentColor" />
                          </div>
                        </div>

                        {/* Challenge Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between">
                            <div>
                              <h3 className="text-xl font-display font-bold text-charcoal mb-2">
                                {challenge.title}
                              </h3>
                              <p className="text-charcoal/70 text-base leading-relaxed mb-2">
                                {challenge.description}
                              </p>
                              <div className="flex items-center gap-4 text-sm">
                                <span className="flex items-center gap-1 text-emerald-600 font-medium">
                                  <CheckCircle size={16} />
                                  Splněno
                                </span>
                                {completedPhoto?.analysisResult && (
                                  <span className="text-charcoal/60">
                                    AI skóre: {Math.round(completedPhoto.analysisResult.confidence * 100)}%
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Photo Preview and Points */}
                            <div className="ml-4 flex-shrink-0 flex items-center gap-4">
                              {/* Photo Preview */}
                              {completedPhoto && (
                                <ChallengePhotoPreview photo={completedPhoto} />
                              )}

                              {/* Points Earned */}
                              <PointsBadge points={challenge.points || 10} />
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Locked Challenges Section */}
        {lockedChallenges.length > 0 && (
          <div className="mb-12">
            <h2 className="text-3xl font-display font-bold text-charcoal mb-8 flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-charcoal/60 to-charcoal/80 rounded-xl flex items-center justify-center">
                <Lock className="text-white" size={20} />
              </div>
              Uzamčené výzvy
            </h2>

            <div className="grid gap-4 sm:gap-6">
              {lockedChallenges.map((challenge, index) => {
                const Icon = getQuestIcon(challenge.title);
                const unlockRequirement = (challenge as any).unlockRequirement || 'Čeká na odemčení';

                return (
                  <Card
                    key={challenge.id}
                    className="bg-gray-100/80 backdrop-blur-sm border border-charcoal/20 cursor-not-allowed opacity-70 shadow-md"
                    data-testid={`locked-challenge-${challenge.id}`}
                  >
                    <CardContent className="p-6">
                      <div className="flex items-center gap-6">
                        {/* Locked Icon */}
                        <div className="relative">
                          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-charcoal/40 to-charcoal/60 flex items-center justify-center shadow-lg">
                            <Lock className="text-white" size={24} />
                          </div>
                          <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-charcoal/50 rounded-full flex items-center justify-center shadow-md">
                            <span className="text-white text-xs font-bold">+{challenge.points}</span>
                          </div>
                        </div>

                        {/* Challenge Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between">
                            <div>
                              <h3 className="text-xl font-display font-bold text-charcoal/70 mb-2">
                                {challenge.title}
                              </h3>
                              <p className="text-charcoal/50 text-base leading-relaxed mb-2">
                                {challenge.description}
                              </p>
                              <div className="flex items-center gap-2 text-sm">
                                <Lock size={16} className="text-charcoal/50" />
                                <span className="text-charcoal/60">{unlockRequirement}</span>
                              </div>
                            </div>

                            {/* Locked Badge */}
                            <div className="ml-4 flex-shrink-0">
                              <div className="px-4 py-2 rounded-full text-sm font-medium bg-charcoal/10 text-charcoal/50 border-2 border-charcoal/20">
                                Uzamčeno
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Empty State */}
        {challenges.length === 0 && !challengesLoading && (
          <div className="text-center py-16">
            <div className="w-24 h-24 bg-charcoal/10 rounded-3xl flex items-center justify-center mx-auto mb-6">
              <Camera className="text-charcoal/40" size={36} />
            </div>
            <h3 className="text-2xl font-display font-bold text-charcoal mb-4">Žádné výzvy nenalezeny</h3>
            <p className="text-charcoal/60 text-lg mb-8">Zkuste obnovit stránku nebo se obraťte na administrátora.</p>
            <GlassButton onClick={() => window.location.reload()}>
              Obnovit stránku
            </GlassButton>
          </div>
        )}
      </div>

      {/* Modern Leaderboard */}
      {!leaderboardLoading && leaderboard.length > 0 && (
        <div className="px-4 sm:px-8 py-16 bg-gradient-to-r from-romantic/5 to-love/5">
          <div className="max-w-6xl mx-auto">
            <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-2xl overflow-hidden">
              <CardContent className="p-8">
                <h2 className="text-3xl font-display font-bold text-charcoal mb-8 flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-gold to-romantic rounded-xl flex items-center justify-center">
                    <Crown className="text-white" size={20} />
                  </div>
                  Nejlepší svatební fotografové
                </h2>

                <div className="space-y-4">
                  {leaderboard.slice(0, 10).map((entry, index) => (
                    <div
                      key={entry.participantName}
                      className={`flex items-center gap-6 p-4 rounded-2xl transition-all hover:shadow-md ${
                        index === 0 ? 'bg-gradient-to-r from-gold/20 to-romantic/20 border border-gold/30' :
                        index === 1 ? 'bg-gradient-to-r from-charcoal/10 to-charcoal/20 border border-charcoal/20' :
                        index === 2 ? 'bg-gradient-to-r from-romantic/10 to-love/20 border border-romantic/20' :
                        'bg-white/60 hover:bg-white/80 border border-white/30'
                      }`}
                    >
                      {/* Rank */}
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-bold shadow-md ${
                        index === 0 ? 'bg-gradient-to-br from-gold to-romantic text-white' :
                        index === 1 ? 'bg-gradient-to-br from-charcoal/70 to-charcoal/90 text-white' :
                        index === 2 ? 'bg-gradient-to-br from-romantic to-love text-white' :
                        'bg-charcoal/20 text-charcoal/70'
                      }`}>
                        {index < 3 ? (index === 0 ? '👑' : index + 1) : index + 1}
                      </div>

                      {/* Profile Picture */}
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-romantic to-love flex items-center justify-center shadow-lg">
                        <Camera className="text-white" size={20} />
                      </div>

                      {/* User Info */}
                      <div className="flex-1 min-w-0">
                        <h3 className={`font-display font-bold text-lg truncate ${
                          index === 0 ? 'text-gold' : 'text-charcoal'
                        }`} data-testid={`text-participant-${index}`}>
                          {getDisplayName(entry.participantName)}
                        </h3>
                        <p className="text-charcoal/60 text-base" data-testid={`text-quests-${index}`}>
                          {entry.completedQuests} úkolů splněno
                        </p>
                      </div>

                      {/* Points */}
                      <div className="text-center">
                        <div className={`text-2xl font-bold ${
                          index === 0 ? 'text-gold' : index === 1 ? 'text-charcoal' : index === 2 ? 'text-romantic' : 'text-romantic'
                        }`} data-testid={`text-points-${index}`}>
                          {entry.totalPoints}
                        </div>
                        <div className="text-sm text-charcoal/60">bodů</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Challenge Modal */}
      <ChallengeModal
        challengeId={selectedChallengeId}
        isOpen={isModalOpen}
        onClose={handleModalClose}
      />
    </div>
  );
}