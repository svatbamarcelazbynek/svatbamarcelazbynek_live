import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Navigation from "@/components/navigation";
import {
  Trophy,
  Star,
  Zap,
  Target,
  Award,
  TrendingUp,
  Calendar,
  Clock,
  Camera,
  GamepadIcon,
} from "lucide-react";

// Define types for better TypeScript support
interface UserLevel {
  level: number;
  experience: number;
  experienceToNext: number;
  title: string;
  badge?: string;
}

interface UserAchievement {
  achievementId: string;
  unlockedAt: string;
  progress: number;
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: string;
  points: number;
  type?: string; // Added type for getRarityColor
}

interface UserStreaks {
  photoUpload: { currentStreak: number; longestStreak: number; lastActivityDate?: string | null };
  questCompletion: { currentStreak: number; longestStreak: number; lastActivityDate?: string | null };
  login?: { currentStreak: number; longestStreak: number; lastActivityDate?: string | null }; // Added login streak
  challenge?: { currentStreak: number; longestStreak: number; lastActivityDate?: string | null }; // Added challenge streak
}

export default function Profile() {
  const queryClient = useQueryClient();
  const [selectedTab, setSelectedTab] = useState<'achievements' | 'streaks' | 'stats'>('achievements');
  const [syncLoading, setSyncLoading] = useState(false);

  // Fetch user level with optimized caching
  const { data: userLevel, isLoading: levelLoading, error: levelError } = useQuery<UserLevel>({
    queryKey: ["/api/user/level"],
    queryFn: async () => {
      const token = localStorage.getItem("auth_token");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch("/api/user/level", {
        credentials: "include",
        headers
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 15 * 60 * 1000, // 15 minutes
    retry: 2,
    refetchOnWindowFocus: false,
    enabled: true,
  });

  // Fetch user achievements with optimized caching
  const { data: userAchievements = [], isLoading: achievementsLoading, error: achievementsError } = useQuery<UserAchievement[]>({
    queryKey: ["/api/user/achievements"],
    queryFn: async () => {
      const token = localStorage.getItem("auth_token");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch("/api/user/achievements", {
        credentials: "include",
        headers
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 15 * 60 * 1000, // 15 minutes
    retry: 2,
    refetchOnWindowFocus: false,
    enabled: true,
  });

  // Fetch all achievements in parallel - remove dependency
  const { data: allAchievements = [], isLoading: allAchievementsLoading } = useQuery<Achievement[]>({
    queryKey: ["/api/achievements"],
    queryFn: async () => {
      const token = localStorage.getItem("auth_token");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch("/api/achievements", {
        credentials: "include",
        headers
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    },
    staleTime: 30 * 60 * 1000, // 30 minutes - static data
    gcTime: 60 * 60 * 1000, // 1 hour
    retry: 1,
    refetchOnWindowFocus: false,
    enabled: true,
  });

  // Fetch user streaks with optimized caching
  const { data: userStreaks, isLoading: streaksLoading, error: streaksError } = useQuery<UserStreaks>({
    queryKey: ["/api/user/streaks"],
    queryFn: async () => {
      const token = localStorage.getItem("auth_token");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch("/api/user/streaks", {
        credentials: "include",
        headers
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 15 * 60 * 1000, // 15 minutes
    retry: 2,
    refetchOnWindowFocus: false,
    enabled: true,
  });

  // Mutation for syncing progress
  const syncProgressMutation = useMutation({
    mutationFn: async () => {
      setSyncLoading(true);
      const token = localStorage.getItem("auth_token");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch("/api/user/sync-progress", {
        method: "POST",
        headers
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/level"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/achievements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/streaks"] });
      setSyncLoading(false);
    },
    onError: (error) => {
      console.error("Failed to sync progress:", error);
      setSyncLoading(false);
    },
  });

  const syncProgress = () => {
    syncProgressMutation.mutate();
  };


  // Fetch quest progress to properly calculate completion stats
  const { data: questProgress = [], isLoading: questProgressLoading } = useQuery<any[]>({
    queryKey: ["/api/user/quest-progress"],
    queryFn: async () => {
      const token = localStorage.getItem("auth_token");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch("/api/user/quest-progress", {
        credentials: "include",
        headers
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 15 * 60 * 1000, // 15 minutes
    retry: 2,
    refetchOnWindowFocus: false,
    enabled: true,
  });

  // Memoized calculations to avoid re-computation - now includes database checks
  const { experienceProgress, unlockedAchievements, lockedAchievements, completedQuestsCount } = useMemo(() => {
    // Calculate progress based on current level requirements
    let progress = 0;
    if (userLevel?.level && userLevel?.experience !== undefined && userLevel?.experienceToNext !== undefined) {
      // Get proper level requirements from level system
      const levelRequirements = [
        { level: 1, experienceRequired: 0 },
        { level: 2, experienceRequired: 100 },
        { level: 3, experienceRequired: 250 },
        { level: 4, experienceRequired: 500 },
        { level: 5, experienceRequired: 1000 },
        { level: 6, experienceRequired: 1500 },
        { level: 7, experienceRequired: 2500 },
        { level: 8, experienceRequired: 4000 },
        { level: 9, experienceRequired: 6000 },
        { level: 10, experienceRequired: 10000 }
      ];

      const currentLevelReq = levelRequirements.find(req => req.level === userLevel.level);
      const nextLevelReq = levelRequirements.find(req => req.level === userLevel.level + 1);

      if (currentLevelReq && nextLevelReq) {
        const currentLevelXP = currentLevelReq.experienceRequired;
        const nextLevelXP = nextLevelReq.experienceRequired;
        const currentProgress = userLevel.experience - currentLevelXP;
        const levelRange = nextLevelXP - currentLevelXP;
        
        if (levelRange > 0) {
          progress = Math.max(0, Math.min(100, (currentProgress / levelRange) * 100));
        }
      } else if (!nextLevelReq) {
        // Max level reached
        progress = 100;
      }
    }

    // Get completed quests count from database
    const completedQuests = Array.isArray(questProgress) 
      ? questProgress.filter((q: any) => q.isCompleted).length 
      : 0;

    // Process achievements with proper filtering
    const unlockedIds = Array.isArray(userAchievements)
      ? userAchievements.map((ua: any) => ua.achievementId).filter(Boolean)
      : [];

    const unlocked = Array.isArray(allAchievements)
      ? allAchievements.filter((a: any) => a && a.id && unlockedIds.includes(a.id))
      : [];

    const locked = Array.isArray(allAchievements)
      ? allAchievements.filter((a: any) => a && a.id && !unlockedIds.includes(a.id))
      : [];

    return {
      experienceProgress: progress,
      unlockedAchievements: unlocked,
      lockedAchievements: locked,
      completedQuestsCount: completedQuests
    };
  }, [userLevel, userAchievements, allAchievements, questProgress]);

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'common': return 'bg-gray-100 text-gray-800 border-gray-300';
      case 'rare': return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'epic': return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'legendary': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'photo': return <Camera size={16} />;
      case 'mini_game': return <GamepadIcon size={16} />;
      case 'social': return <Star size={16} />;
      case 'special': return <Zap size={16} />;
      default: return <Award size={16} />;
    }
  };

  // Only show full loading for critical data
  const isCriticalLoading = levelLoading && achievementsLoading && streaksLoading && questProgressLoading;

  // Check if any error is related to authentication
  const hasAuthError = [levelError, achievementsError, streaksError].some(error =>
    error && (error.message.includes('401') || error.message.includes('Neplatný nebo vypršený token') || error.message.includes('Přihlášení je vyžadováno'))
  );

  // If authentication error, clear auth data and redirect - run only once
  useEffect(() => {
    if (hasAuthError) {
      console.log('Authentication error detected, cleaning up...');
      // Set flag to prevent multiple executions
      const cleanupKey = 'auth_cleanup_in_progress';
      if (localStorage.getItem(cleanupKey)) {
        return; // Already cleaning up
      }

      localStorage.setItem(cleanupKey, 'true');
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');

      // Redirect immediately without delay
      window.location.replace('/');
    }
  }, [hasAuthError]);

  // If authentication error, show cleanup message
  if (hasAuthError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blush via-cream to-sage p-4 md:p-8">
        <div className="max-w-6xl mx-auto pt-20 md:pt-24">
          <div className="text-center py-12">
            <Trophy size={48} className="text-charcoal/30 mx-auto mb-4" />
            <p className="text-charcoal/70 mb-4">Vaše relace vypršela</p>
            <p className="text-charcoal/50 text-sm mb-4">
              Čistíme neplatné údaje a přesměrováváme...
            </p>
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-romantic"></div>
          </div>
        </div>
      </div>
    );
  }

  // Show error state only if ALL critical queries fail with non-auth errors
  if (levelError && achievementsError && streaksError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blush via-cream to-sage p-4 md:p-8">
        <div className="max-w-6xl mx-auto pt-20 md:pt-24">
          <div className="text-center py-12">
            <Trophy size={48} className="text-charcoal/30 mx-auto mb-4" />
            <p className="text-charcoal/70 mb-4">Nepodařilo se načíst profil</p>
            <p className="text-charcoal/50 text-sm mb-4">
              {levelError && `Úroveň: ${levelError.message}`}<br/>
              {achievementsError && `Achievementy: ${achievementsError.message}`}<br/>
              {streaksError && `Série: ${streaksError.message}`}
            </p>
            <Button onClick={() => window.location.reload()} data-testid="button-retry-profile">
              Zkusit znovu
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Show loading only if ALL critical data is loading
  if (isCriticalLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blush via-cream to-sage p-4 md:p-8">
        <div className="max-w-6xl mx-auto pt-20 md:pt-24">
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-romantic"></div>
            <p className="mt-4 text-charcoal/70">Načítání profilu...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blush via-cream to-sage">
      <div className="max-w-6xl mx-auto space-y-8 p-4 md:p-8 pt-20 md:pt-24">

        {/* Profile Header */}
        <div className="bg-white/90 backdrop-blur-sm rounded-3xl p-8 shadow-lg border border-white/30">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="w-24 h-24 bg-gradient-to-br from-gold to-yellow-400 rounded-full flex items-center justify-center">
              <span className="text-4xl">{userLevel?.badge || "🌟"}</span>
            </div>

            <div className="flex-1 text-center md:text-left">
              <h1 className="font-display text-3xl font-bold text-charcoal mb-2">
                {userLevel?.title || "Svatební nováček"}
              </h1>
              <p className="text-lg text-charcoal/70 mb-4">
                Úroveň {userLevel?.level || 1} • {userLevel?.experience || 0} XP
              </p>

              <div className="space-y-2">
                <div className="flex justify-between text-sm text-charcoal/60">
                  <span>Pokrok k další úrovni</span>
                  <span>
                    {levelLoading ? (
                      <div className="h-4 w-20 bg-charcoal/10 rounded animate-pulse inline-block"></div>
                    ) : (
                      `${userLevel?.experienceToNext || 0} XP zbývá`
                    )}
                  </span>
                </div>
                <Progress value={levelLoading ? 0 : experienceProgress} className="w-full" />
              </div>
            </div>

            <div className="flex gap-4 text-center">
              <div className="bg-romantic/10 rounded-lg p-4">
                <div className="font-bold text-2xl text-romantic">{unlockedAchievements.length}</div>
                <div className="text-xs text-charcoal/60">achievementů</div>
              </div>
              <div className="bg-gold/10 rounded-lg p-4">
                <div className="font-bold text-2xl text-gold">{completedQuestsCount}</div>
                <div className="text-xs text-charcoal/60">splněných výzev</div>
              </div>
              <div className="bg-blue/10 rounded-lg p-4">
                <div className="font-bold text-2xl text-blue-600">{userStreaks?.photoUpload?.currentStreak || 0}</div>
                <div className="text-xs text-charcoal/60">denní série</div>
              </div>
            </div>
          </div>
        </div>

        {/* Gamification Tabs */}
        <Tabs defaultValue="achievements" className="space-y-8">
          <TabsList className="grid w-full grid-cols-3 bg-white/50 backdrop-blur-sm" data-testid="profile-tabs">
            <TabsTrigger value="achievements" className="flex items-center gap-2" data-testid="tab-achievements">
              <Trophy size={16} />
              Achievementy
            </TabsTrigger>
            <TabsTrigger value="streaks" className="flex items-center gap-2" data-testid="tab-streaks">
              <TrendingUp size={16} />
              Denní série
            </TabsTrigger>
            <TabsTrigger value="stats" className="flex items-center gap-1 text-xs" data-testid="tab-stats">
              <Target size={14} />
              Statistiky
            </TabsTrigger>
          </TabsList>

          {/* Achievements Tab */}
          <TabsContent value="achievements">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Unlocked Achievements */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Trophy className="text-gold" size={20} />
                    Odemčené achievementy ({unlockedAchievements.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {unlockedAchievements.map((achievement: any) => (
                    <div key={achievement.id} className="flex items-center gap-4 p-4 bg-gradient-to-r from-gold/10 to-yellow-400/10 rounded-lg border border-gold/20" data-testid={`achievement-unlocked-${achievement.id}`}>
                      <span className="text-2xl">{achievement.icon || "🏆"}</span>
                      <div className="flex-1">
                        <h4 className="font-medium text-charcoal">{achievement.title || "Neznámý achievement"}</h4>
                        <p className="text-sm text-charcoal/60">{achievement.description || "Popis není k dispozici"}</p>
                        <div className="flex items-center gap-2 mt-2">
                          {getTypeIcon(achievement.type || "special")}
                          <Badge className={getRarityColor(achievement.rarity || "common")}>
                            {achievement.rarity || "common"}
                          </Badge>
                          <span className="text-xs text-gold">+{achievement.points || 0} bodů</span>
                        </div>
                      </div>
                    </div>
                  ))}

                  {unlockedAchievements.length === 0 && (
                    <div className="text-center py-8">
                      <Trophy size={48} className="text-charcoal/30 mx-auto mb-4" />
                      <p className="text-charcoal/60">Zatím žádné achievementy.</p>
                      <p className="text-charcoal/50 text-sm">Začněte fotografovat a hrát mini-hry!</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Locked Achievements */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="text-charcoal/60" size={20} />
                    K odemčení ({lockedAchievements.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {allAchievementsLoading ? (
                    <div className="text-center py-8">
                      <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-charcoal/30"></div>
                      <p className="mt-2 text-charcoal/60 text-sm">Načítání achievementů...</p>
                    </div>
                  ) : (
                    lockedAchievements.slice(0, 8).map((achievement: any) => (
                      <div key={achievement.id} className="flex items-center gap-4 p-4 bg-white/50 rounded-lg border border-white/30 opacity-70" data-testid={`achievement-locked-${achievement.id}`}>
                        <span className="text-2xl grayscale">{achievement.icon || "🏆"}</span>
                        <div className="flex-1">
                          <h4 className="font-medium text-charcoal">{achievement.title || "Neznámý achievement"}</h4>
                          <p className="text-sm text-charcoal/60">{achievement.description || "Popis není k dispozici"}</p>
                          <div className="flex items-center gap-2 mt-2">
                            {getTypeIcon(achievement.type || "special")}
                            <Badge variant="outline" className="text-xs">
                              {achievement.rarity || "common"}
                            </Badge>
                            <span className="text-xs text-charcoal/50">+{achievement.points || 0} bodů</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Streaks Tab */}
          <TabsContent value="streaks">
            <div className="grid gap-6 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Camera className="text-blue-600" size={20} />
                    Foto série
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-center space-y-4">
                    <div className="text-4xl font-bold text-blue-600">
                      {userStreaks?.photoUpload?.currentStreak || 0}
                    </div>
                    <p className="text-sm text-charcoal/60">dnů v řadě</p>
                    <div className="text-xs text-charcoal/50">
                      Nejdelší: {userStreaks?.photoUpload?.longestStreak || 0} dnů
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="text-green-600" size={20} />
                    Přihlášení
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-center space-y-4">
                    <div className="text-4xl font-bold text-green-600">
                      {userStreaks?.login?.currentStreak || 0}
                    </div>
                    <p className="text-sm text-charcoal/60">dnů v řadě</p>
                    <div className="text-xs text-charcoal/50">
                      Nejdelší: {userStreaks?.login?.longestStreak || 0} dnů
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="text-purple-600" size={20} />
                    Výzvy
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-center space-y-4">
                    <div className="text-4xl font-bold text-purple-600">
                      {userStreaks?.questCompletion?.currentStreak || 0}
                    </div>
                    <p className="text-sm text-charcoal/60">dnů v řadě</p>
                    <div className="text-xs text-charcoal/50">
                      Nejdelší: {userStreaks?.questCompletion?.longestStreak || 0} dnů
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Stats Tab */}
          <TabsContent value="stats">
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Celkové statistiky</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-charcoal/70">Celková úroveň</span>
                    <span className="font-bold">{userLevel?.level || 1}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-charcoal/70">Celkové XP</span>
                    <span className="font-bold">{userLevel?.experience || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-charcoal/70">Splněné výzvy</span>
                    <span className="font-bold">{completedQuestsCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-charcoal/70">Achievementy</span>
                    <span className="font-bold">{unlockedAchievements.length}/{allAchievements.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-charcoal/70">Achievement rate</span>
                    <span className="font-bold">
                      {allAchievements.length > 0
                        ? Math.round((unlockedAchievements.length / allAchievements.length) * 100)
                        : 0}%
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Aktivita</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-charcoal/70">Nejdelší foto série</span>
                    <span className="font-bold">{userStreaks?.photoUpload?.longestStreak || 0} dnů</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-charcoal/70">Aktuální série</span>
                    <span className="font-bold">{userStreaks?.photoUpload?.currentStreak || 0} dnů</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-charcoal/70">Poslednia aktivita</span>
                    <span className="font-bold text-sm">
                      {userStreaks?.photoUpload?.lastActivityDate
                        ? new Date(userStreaks.photoUpload.lastActivityDate).toLocaleDateString('cs-CZ')
                        : 'Nikdy'
                      }
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}