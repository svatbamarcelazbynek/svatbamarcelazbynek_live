import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Users, Camera, Trophy, Settings, Plus, Edit, Trash2, CheckCircle, XCircle, Heart, Eye, Shield, AlertTriangle, CheckSquare, Square, Zap, TrendingUp, RotateCcw, Calendar, Utensils, Clock, Star, MapPin, Sparkles, Music } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cs } from "date-fns/locale";
import { Link } from "wouter";
import type { QuestChallenge, UploadedPhoto, User, QuestProgress } from "@shared/schema";
// Navigation removed - rendered in App.tsx
import { BehaviorAnalytics, AiInsightsDisplay, DynamicAiRecommendations } from "@/components/behavior-analytics";
import SystemStatus from "@/components/system-status";
import { useAuth } from "@/contexts/auth-context";
import { DatabaseErrorBoundary } from "@/components/ui/database-error-boundary";
import { AuthErrorBoundary } from "@/components/ui/auth-error-boundary";
import { NetworkErrorBoundary } from "@/components/ui/network-error-boundary";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import ContentManagementStory from "@/components/content-management-story";
import ContentManagementTimeline from "@/components/content-management-timeline";
import ContentManagementMenu from "@/components/content-management-menu";
import ContentManagementMusic from "@/components/content-management-music";



// Storage info interface
interface StorageInfo {
  uploadsSize: number;
  totalFiles: number;
  averageFileSize: number;
  largestFiles: { name: string; size: number }[];
}

// Form schemas
const challengeSchema = z.object({
  title: z.string().min(1, "Název je povinný"),
  description: z.string().min(1, "Popis je povinný"),
  targetPhotos: z.number().min(1, "Minimálně 1 fotka"),
  points: z.number().min(1, "Minimálně 1 bod"),
  isActive: z.boolean(),
});

type ChallengeFormData = z.infer<typeof challengeSchema>;

// Placeholder for PerformanceMonitor component
const PerformanceMonitor = () => {
  return (
    <div className="p-4 border border-dashed border-gray-300 rounded-md text-center text-gray-500">
      Feature coming soon: Monitor page load times and network throttling simulation.
    </div>
  );
};

// Admin access control component
function AdminAccessControl({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-rose-50 flex items-center justify-center">
        <div className="text-center p-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Přístup zamítnut</h1>
          <p className="text-gray-600 mb-6">Pro přístup k admin sekci se musíte přihlásit.</p>
          <Link href="/login">
            <Button>Přihlásit se</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!user.isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-rose-50 flex items-center justify-center">
        <div className="text-center p-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Přístup zamítnut</h1>
          <p className="text-gray-600 mb-6">Nemáte oprávnění pro přístup k admin sekci.</p>
          <Link href="/">
            <Button>Zpět na domovskou stránku</Button>
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function AdminPageContent() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingChallenge, setEditingChallenge] = useState<QuestChallenge | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("challenges");

  const handleTabChange = (value: string) => {
    console.log('Tab clicked:', value);
    setActiveTab(value);
  };

  // Fetch storage info
  const { data: storageInfo, isLoading: storageLoading } = useQuery({
    queryKey: ["/api/storage-info"],
    refetchOnWindowFocus: true,
    refetchInterval: 60000, // Obnovuj každých 60 sekund
  }) as { data: StorageInfo | undefined; isLoading: boolean };

  // Bulk selection states
  const [selectedChallenges, setSelectedChallenges] = useState<string[]>([]);
  const [selectedPhotos, setSelectedPhotos] = useState<string[]>([]);

  // Fetch data
  const { data: challenges = [], isLoading: challengesLoading } = useQuery<QuestChallenge[]>({
    queryKey: ["/api/quest-challenges"],
    queryFn: () => apiRequest("/api/quest-challenges"),
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Obnovuj každých 30 sekund
  });

  const { data: photoData, isLoading: photosLoading } = useQuery({
    queryKey: ["/api/photos"],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Obnovuj každých 30 sekund
  });

  const photos = (photoData as any)?.photos || photoData || [];
  const users = (photoData as any)?.users || {};

  const { data: progressData, isLoading: progressLoading } = useQuery<QuestProgress[]>({
    queryKey: ["/api/quest-progress"],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Obnovuj každých 30 sekund
  });

  // Ensure progress is always an array
  const progress = Array.isArray(progressData) ? progressData : [];

  // Fetch wedding details
  const { data: weddingDetails, isLoading: weddingDetailsLoading } = useQuery({
    queryKey: ["/api/wedding-details"],
    queryFn: () => fetch("/api/wedding-details").then(res => {
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      return res.json();
    }),
    refetchOnWindowFocus: true,
    retry: 3,
    retryDelay: 1000,
  }) as { data: any | undefined; isLoading: boolean };

  // Form setup
  const form = useForm<ChallengeFormData>({
    resolver: zodResolver(challengeSchema),
    defaultValues: {
      title: "",
      description: "",
      targetPhotos: 1,
      points: 10,
      isActive: true,
    },
  });

  // Wedding details form
  const weddingDetailsSchema = z.object({
    weddingDate: z.string().min(1, "Datum svatby je povinné"),
    ceremonyTime: z.string().min(1, "Čas obřadu je povinný"),
    venue: z.string().min(1, "Místo konání je povinné"),
    venueAddress: z.string().min(1, "Adresa je povinná"),
    groomName: z.string().min(1, "Jméno ženicha je povinné"),
    brideName: z.string().min(1, "Jméno nevěsty je povinné"),
    description: z.string().optional(),
    mapyUrl: z.string().url("Neplatná URL").optional().or(z.literal("")),
    googleMapsUrl: z.string().url("Neplatná URL").optional().or(z.literal("")),
    dressCode: z.string().optional(),
    specialInstructions: z.string().optional(),
    contactEmail: z.string().email("Neplatný e-mail").optional().or(z.literal("")),
    contactPhone: z.string().optional(),
  });

  type WeddingDetailsFormData = z.infer<typeof weddingDetailsSchema>;

  const weddingForm = useForm<WeddingDetailsFormData>({
    resolver: zodResolver(weddingDetailsSchema),
    defaultValues: {
      weddingDate: "2025-10-11",
      ceremonyTime: "12:00",
      venue: "Stará Pošta, Kovalovice 109",
      venueAddress: "Kovalovice 109, 664 07 Kovalovice",
      groomName: "Zbyněk",
      brideName: "Marcela",
      description: "",
      mapyUrl: "",
      googleMapsUrl: "",
      dressCode: "",
      specialInstructions: "",
      contactEmail: "",
      contactPhone: "",
    },
  });

  // Set form values when wedding details are loaded
  useEffect(() => {
    if (weddingDetails && !weddingDetailsLoading) {
      try {
        const weddingDate = new Date(weddingDetails.weddingDate);
        const formData = {
          weddingDate: isNaN(weddingDate.getTime()) ? "2025-10-11" : weddingDate.toISOString().split('T')[0],
          ceremonyTime: weddingDetails.ceremonyTime || "12:00",
          venue: weddingDetails.venue || "",
          venueAddress: weddingDetails.venueAddress || "",
          groomName: weddingDetails.groomName || "",
          brideName: weddingDetails.brideName || "",
          description: weddingDetails.description || "",
          mapyUrl: weddingDetails.mapyUrl || "",
          googleMapsUrl: weddingDetails.googleMapsUrl || "",
          dressCode: weddingDetails.dressCode || "",
          specialInstructions: weddingDetails.specialInstructions || "",
          contactEmail: weddingDetails.contactEmail || "",
          contactPhone: weddingDetails.contactPhone || "",
        };
        
        weddingForm.reset(formData);
        console.log("Wedding form reset with data:", formData);
      } catch (error) {
        console.error("Error resetting wedding form:", error);
      }
    }
  }, [weddingDetails, weddingDetailsLoading, weddingForm]);

  // Mutations
  const createChallengeMutation = useMutation({
    mutationFn: (data: ChallengeFormData) =>
      apiRequest("/api/admin/challenges", { 
        method: "POST", 
        body: JSON.stringify(data),
        headers: {
          'Content-Type': 'application/json'
        }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      toast({ title: "Úspěch", description: "Výzva byla vytvořena" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      console.error('Create challenge error:', error);
      toast({ 
        title: "Chyba", 
        description: error.message || "Nepodařilo se vytvořit výzvu",
        variant: "destructive"
      });
    },
  });

  const updateChallengeMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: ChallengeFormData }) =>
      apiRequest(`/api/admin/challenges/${id}`, { 
        method: "PUT", 
        body: JSON.stringify(data),
        headers: {
          'Content-Type': 'application/json'
        }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      toast({ title: "Úspěch", description: "Výzva byla aktualizována" });
      setIsDialogOpen(false);
      setEditingChallenge(null);
      form.reset();
    },
    onError: (error: any) => {
      console.error('Update challenge error:', error);
      toast({ 
        title: "Chyba", 
        description: error.message || "Nepodařilo se aktualizovat výzvu",
        variant: "destructive"
      });
    },
  });

  const deleteChallengeMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/admin/challenges/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      toast({ title: "Úspěch", description: "Výzva byla smazána" });
    },
  });

  const deletePhotoMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/admin/photos/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/photos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges/all-with-status"] });
      toast({ title: "Úspěch", description: "Fotka byla smazána" });
    },
  });

  const togglePhotoVerificationMutation = useMutation({
    mutationFn: ({ id, isVerified }: { id: string; isVerified: boolean }) =>
      apiRequest(`/api/admin/photos/${id}/verify`, { method: "POST", body: JSON.stringify({ isVerified }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/photos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges/all-with-status"] });
      toast({ title: "Úspěch", description: "Stav ověření byl změněn" });
    },
  });

  const bulkDeletePhotosMutation = useMutation({
    mutationFn: (photoIds: string[]) =>
      apiRequest("/api/admin/photos/bulk-delete", { method: "POST", body: JSON.stringify({ photoIds }) }),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/photos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges/all-with-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-progress"] });
      setSelectedPhotos([]);
      toast({
        title: "Hromadné mazání dokončeno",
        description: data.message
      });
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se smazat fotky",
        variant: "destructive"
      });
    },
  });

  const bulkDeleteChallengesMutation = useMutation({
    mutationFn: (challengeIds: string[]) =>
      apiRequest("/api/admin/challenges/bulk-delete", { method: "POST", body: JSON.stringify({ challengeIds }) }),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      setSelectedChallenges([]);
      toast({
        title: "Hromadné mazání dokončeno",
        description: data.message
      });
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se smazat výzvy",
        variant: "destructive"
      });
    },
  });

  // Mass control mutations
  const massControlMutation = useMutation({
    mutationFn: ({ action, data }: { action: string; data?: any }) =>
      apiRequest(`/api/admin/challenges/mass-${action}`, { method: "POST", body: data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges/all-with-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/photos"] });
      toast({ title: "Úspěch", description: "Operace byla dokončena" });
    },
  });

  const resetProgressMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/admin/progress/reset-all", { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quest-progress"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges/all-with-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/photos"] });
      toast({ title: "Úspěch", description: "Pokrok všech hráčů byl resetován" });
    },
  });

  const updateWeddingDetailsMutation = useMutation({
    mutationFn: (data: WeddingDetailsFormData) =>
      apiRequest("/api/admin/wedding-details", {
        method: "PUT",
        body: JSON.stringify({
          ...data,
          weddingDate: new Date(data.weddingDate).toISOString(),
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wedding-details"] });
      toast({ title: "Úspěch", description: "Svatební detaily byly aktualizovány" });
    },
    onError: (error: any) => {
      console.error('Update wedding details error:', error);
      toast({ 
        title: "Chyba", 
        description: error.message || "Nepodařilo se aktualizovat svatební detaily",
        variant: "destructive"
      });
    },
  });

  const bulkVerifyPhotosMutation = useMutation({
    mutationFn: (photoIds: string[]) =>
      apiRequest("/api/admin/photos/bulk-verify", { method: "POST", body: JSON.stringify({ photoIds }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/photos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges/all-with-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quest-progress"] });
      setSelectedPhotos([]);
      toast({ title: "Úspěch", description: "Fotky byly schváleny" });
    },
  });

  // Handle form submission
  const onSubmit = (data: ChallengeFormData) => {
    console.log('Submitting challenge data:', data);
    if (editingChallenge) {
      updateChallengeMutation.mutate({ id: editingChallenge.id, data });
    } else {
      createChallengeMutation.mutate(data);
    }
  };

  // Handle edit
  const handleEdit = (challenge: QuestChallenge) => {
    setEditingChallenge(challenge);
    form.setValue("title", challenge.title);
    form.setValue("description", challenge.description);
    form.setValue("targetPhotos", challenge.targetPhotos);
    form.setValue("points", challenge.points);
    form.setValue("isActive", challenge.isActive);
    setIsDialogOpen(true);
  };

  // Handle new challenge
  const handleNew = () => {
    setEditingChallenge(null);
    form.reset();
    setIsDialogOpen(true);
  };

  // Enhanced difficulty management
  const handleToggleChallengesByDifficulty = async (difficulty: 'easy' | 'medium' | 'hard' | 'expert') => {
    try {
      const response = await apiRequest(`/api/admin/challenges/mass-unlock-by-difficulty`, {
        method: "POST",
        body: JSON.stringify({ difficulty }),
        headers: { 'Content-Type': 'application/json' }
      });

      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      toast({ title: "Úspěch", description: response.message });
    } catch (error: any) {
      toast({ 
        title: "Chyba", 
        description: error.message || `Chyba při ovládání výzev obtížnosti ${difficulty}`,
        variant: "destructive"
      });
    }
  };

  // Category-based toggle
  const handleToggleChallengesByCategory = async (category: string) => {
    try {
      const response = await apiRequest("/api/admin/challenges/mass-unlock", {
        method: "POST",
        body: JSON.stringify({ 
          criteria: { byCategory: category }
        }),
        headers: { 'Content-Type': 'application/json' }
      });

      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      toast({ title: "Úspěch", description: response.message });
    } catch (error: any) {
      toast({ 
        title: "Chyba", 
        description: error.message || `Chyba při ovládání výzev kategorie ${category}`,
        variant: "destructive"
      });
    }
  };

  // Schedule unlock by time
  const handleScheduleUnlock = async (timeSlot: 'morning' | 'evening' | 'ceremony') => {
    try {
      const today = new Date();
      const weddingDate = new Date('2025-10-11');
      let targetDate: Date;

      switch (timeSlot) {
        case 'morning':
          targetDate = new Date(weddingDate);
          targetDate.setHours(8, 0, 0, 0);
          break;
        case 'evening':
          targetDate = new Date(weddingDate);
          targetDate.setHours(18, 0, 0, 0);
          break;
        case 'ceremony':
          targetDate = new Date(weddingDate);
          targetDate.setHours(14, 0, 0, 0);
          break;
        default:
          targetDate = new Date();
      }

      // Get challenges that aren't unlocked yet
      const availableChallenges = challenges.filter(c => !c.isActive);
      const challengeIds = availableChallenges.slice(0, 5).map(c => c.id); // Schedule first 5

      if (challengeIds.length === 0) {
        toast({ title: "Info", description: "Žádné výzvy k naplánování" });
        return;
      }

      const response = await apiRequest("/api/admin/challenges/schedule-unlock", {
        method: "POST",
        body: JSON.stringify({ 
          challengeIds,
          unlockDate: targetDate.toISOString()
        }),
        headers: { 'Content-Type': 'application/json' }
      });

      queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
      toast({ title: "Úspěch", description: response.message });
    } catch (error: any) {
      toast({ 
        title: "Chyba", 
        description: error.message || `Chyba při plánování odemčení pro ${timeSlot}`,
        variant: "destructive"
      });
    }
  };

  // Bulk selection handlers
  const toggleChallengeSelection = (id: string) => {
    setSelectedChallenges(prev =>
      prev.includes(id)
        ? prev.filter(x => x !== id)
        : [...prev, id]
    );
  };

  const togglePhotoSelection = (id: string) => {
    setSelectedPhotos(prev =>
      prev.includes(id)
        ? prev.filter(x => x !== id)
        : [...prev, id]
    );
  };

  const selectAllChallenges = () => {
    setSelectedChallenges(challenges.map((c: QuestChallenge) => c.id));
  };

  const clearChallengeSelection = () => {
    setSelectedChallenges([]);
  };

  const selectAllPhotos = () => {
    setSelectedPhotos(photos.map((p: UploadedPhoto) => p.id));
  };

  const clearPhotoSelection = () => {
    setSelectedPhotos([]);
  };

  const handleBulkDeleteChallenges = () => {
    if (selectedChallenges.length === 0) return;

    if (confirm(`Opravdu chcete smazat ${selectedChallenges.length} výzev?`)) {
      bulkDeleteChallengesMutation.mutate(selectedChallenges);
    }
  };

  const handleBulkDeletePhotos = () => {
    if (selectedPhotos.length === 0) return;

    if (confirm(`Opravdu chcete smazat ${selectedPhotos.length} fotek?`)) {
      bulkDeletePhotosMutation.mutate(selectedPhotos);
    }
  };

  // Game control handlers
  const handleActivateAllChallenges = () => {
    massControlMutation.mutate({ action: "unlock" });
  };

  const handleDeactivateAllChallenges = () => {
    massControlMutation.mutate({ action: "lock" });
  };

  const handleToggleChallengesByPoints = (points: number) => {
    const targetChallenges = challenges.filter(c => points === 15 ? c.points <= 15 : c.points === points);
    const allActive = targetChallenges.every(c => c.isActive);
    massControlMutation.mutate({
      action: allActive ? "lock-by-points" : "unlock-by-points",
      data: { points }
    });
  };

  const handleResetAllProgress = () => {
    if (window.confirm("Opravdu chcete resetovat pokrok všech hráčů? Tato akce je nevratná.")) {
      resetProgressMutation.mutate();
    }
  };

  const handleExportData = () => {
    const data = {
      challenges,
      photos,
      progress,
      exportDate: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wedding-game-data-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onWeddingDetailsSubmit = (data: WeddingDetailsFormData) => {
    console.log('Submitting wedding details:', data);
    updateWeddingDetailsMutation.mutate(data);
  };

  const handleBulkVerifyPhotos = () => {
    if (selectedPhotos.length > 0) {
      bulkVerifyPhotosMutation.mutate(selectedPhotos);
    }
  };

  const handleSelectAllPhotos = (checked: boolean) => {
    if (checked) {
      setSelectedPhotos(photos.map((p: UploadedPhoto) => p.id));
    } else {
      setSelectedPhotos([]);
    }
  };

  const handleRefreshData = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/quest-challenges"] });
    queryClient.invalidateQueries({ queryKey: ["/api/photos"] });
    queryClient.invalidateQueries({ queryKey: ["/api/quest-progress"] });
    queryClient.invalidateQueries({ queryKey: ["/api/admin/storage"] });
    toast({ title: "Data obnovena", description: "Všechna data byla znovu načtena ze serveru" });
  };

  // Statistics
  const stats = {
    totalChallenges: challenges.length,
    activeChallenges: challenges.filter((c: QuestChallenge) => c.isActive).length,
    totalPhotos: photos.length,
    verifiedPhotos: photos.filter((p: UploadedPhoto) => p.isVerified).length,
    totalLikes: photos.reduce((sum: number, p: any) => sum + (p.likes || 0), 0),
    uniqueUploaders: new Set(photos.map((p: any) => p.uploaderName)).size,
  };


  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-rose-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="container mx-auto px-4 py-8 pt-24">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
              Administrace
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Správa výzev, fotek a uživatelů svatební platformy
            </p>
          </div>
          <Button
            onClick={handleRefreshData}
            variant="outline"
            data-testid="button-refresh-data"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Obnovit data
          </Button>
        </div>

        {/* Enhanced Statistics Cards with Animations */}
        <motion.div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 mb-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          {[
            { key: 'challenges', icon: Trophy, title: 'Výzvy', value: `${stats.activeChallenges}/${stats.totalChallenges}`, subtitle: 'odemčené/celkem', color: 'text-blue-600' },
            { key: 'photos', icon: Camera, title: 'Fotky', value: `${stats.verifiedPhotos}/${stats.totalPhotos}`, subtitle: 'ověřené/celkem', color: 'text-green-600' },
            { key: 'likes', icon: Heart, title: 'Srdíčka', value: stats.totalLikes, subtitle: 'celkem', color: 'text-red-600' },
            { key: 'users', icon: Users, title: 'Uživatelé', value: stats.uniqueUploaders, subtitle: 'aktivní', color: 'text-purple-600' }
          ].map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.key}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
              >
                <motion.div
                  whileHover={{
                    scale: 1.05,
                    boxShadow: "0 10px 25px rgba(0,0,0,0.1)"
                  }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                >
                  <Card data-testid={`card-stat-${stat.key}`} className="overflow-hidden">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                      <motion.div
                        animate={{ rotate: [0, 10, -10, 0] }}
                        transition={{ duration: 2, delay: 1 + index * 0.2, repeat: 1 }}
                      >
                        <Icon className={`h-4 w-4 ${stat.color}`} />
                      </motion.div>
                    </CardHeader>
                    <CardContent>
                      <motion.div
                        className="text-2xl font-bold"
                        data-testid={`text-${stat.key}-count`}
                        initial={{ scale: 0.8 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.3, delay: 0.3 + index * 0.1 }}
                      >
                        {stat.value}
                      </motion.div>
                      <motion.p
                        className="text-xs text-muted-foreground"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.4, delay: 0.5 + index * 0.1 }}
                      >
                        {stat.subtitle}
                      </motion.p>
                    </CardContent>

                  </Card>
                </motion.div>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Main Content Tabs - Optimized for Mobile */}
        <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
          {/* Mobile Dropdown Selector */}
          <div className="block md:hidden">
            <select 
              value={activeTab} 
              onChange={(e) => handleTabChange(e.target.value)}
              className="w-full p-3 border rounded-lg bg-white text-sm font-medium"
            >
              <option value="challenges">🏆 Výzvy</option>
              <option value="photos">📸 Fotky</option>
              <option value="progress">👥 Pokrok</option>
              <option value="wedding-details">💒 Svatební detaily</option>
              <option value="story">💝 Příběh</option>
              <option value="timeline">⏰ Program</option>
              <option value="menu">🍽️ Menu</option>
              <option value="music">🎵 Hudba</option>
              <option value="ai-analytics">👁️ AI Analytics</option>
              <option value="game-control">⚙️ Hra</option>
              <option value="system-status">🛡️ Stav systému</option>
              <option value="storage">💾 Úložiště</option>
            </select>
          </div>

          {/* Desktop Tabs */}
          <TabsList className="hidden md:grid w-full grid-cols-12 relative z-10">
            <TabsTrigger 
              value="challenges" 
              data-testid="tab-challenges"
              onClick={() => handleTabChange('challenges')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Trophy className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Výzvy</span>
            </TabsTrigger>
            <TabsTrigger 
              value="photos" 
              data-testid="tab-photos"
              onClick={() => handleTabChange('photos')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Camera className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Fotky</span>
            </TabsTrigger>
            <TabsTrigger 
              value="progress" 
              data-testid="tab-progress"
              onClick={() => handleTabChange('progress')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Users className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Pokrok</span>
            </TabsTrigger>
            <TabsTrigger 
              value="wedding-details" 
              data-testid="tab-wedding-details"
              onClick={() => handleTabChange('wedding-details')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Calendar className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Svatba</span>
            </TabsTrigger>
            <TabsTrigger 
              value="story" 
              data-testid="tab-story"
              onClick={() => handleTabChange('story')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Heart className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Příběh</span>
            </TabsTrigger>
            <TabsTrigger 
              value="timeline" 
              data-testid="tab-timeline"
              onClick={() => handleTabChange('timeline')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Calendar className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Program</span>
            </TabsTrigger>
            <TabsTrigger 
              value="menu" 
              data-testid="tab-menu"
              onClick={() => handleTabChange('menu')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Utensils className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Menu</span>
            </TabsTrigger>
            <TabsTrigger 
              value="music" 
              data-testid="tab-music"
              onClick={() => handleTabChange('music')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Music className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Hudba</span>
            </TabsTrigger>
            <TabsTrigger 
              value="ai-analytics" 
              data-testid="tab-ai-analytics"
              onClick={() => handleTabChange('ai-analytics')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Eye className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">AI</span>
            </TabsTrigger>
            <TabsTrigger 
              value="game-control" 
              data-testid="tab-game-control"
              onClick={() => handleTabChange('game-control')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Settings className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Hra</span>
            </TabsTrigger>
            <TabsTrigger 
              value="system-status" 
              data-testid="tab-system-status"
              onClick={() => handleTabChange('system-status')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Shield className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Systém</span>
            </TabsTrigger>
            <TabsTrigger 
              value="storage" 
              data-testid="tab-storage"
              onClick={() => handleTabChange('storage')}
              className="cursor-pointer text-xs lg:text-sm"
            >
              <Shield className="h-3 w-3 lg:h-4 lg:w-4 mr-1 lg:mr-2" />
              <span className="hidden lg:inline">Úložiště</span>
            </TabsTrigger>
          </TabsList>

          {/* Challenges Tab */}
          <TabsContent value="challenges">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Správa výzev</CardTitle>
                  <CardDescription>
                    Vytvářejte a upravujte fotografické výzvy pro hosty
                  </CardDescription>
                </div>
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={handleNew} data-testid="button-create-challenge">
                      <Plus className="h-4 w-4 mr-2" />
                      Nová výzva
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>
                        {editingChallenge ? "Upravit výzvu" : "Nová výzva"}
                      </DialogTitle>
                      <DialogDescription>
                        {editingChallenge ? "Upravte existující výzvu" : "Vytvořte novou fotografickou výzvu"}
                      </DialogDescription>
                    </DialogHeader>
                    <Form {...form}>
                      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                          control={form.control}
                          name="title"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Název</FormLabel>
                              <FormControl>
                                <Input placeholder="Název výzvy" {...field} data-testid="input-challenge-title" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="description"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Popis</FormLabel>
                              <FormControl>
                                <Textarea placeholder="Popis výzvy" {...field} data-testid="input-challenge-description" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <div className="grid grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="targetPhotos"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Počet fotek</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    {...field}
                                    onChange={e => field.onChange(parseInt(e.target.value))}
                                    data-testid="input-challenge-photos"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="points"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Body</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    {...field}
                                    onChange={e => field.onChange(parseInt(e.target.value))}
                                    data-testid="input-challenge-points"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        <FormField
                          control={form.control}
                          name="isActive"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Odemčeno</FormLabel>
                                <FormDescription>
                                  Výzva je dostupná pro uživatele
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Switch
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="switch-challenge-active"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                        <DialogFooter>
                          <Button
                            type="submit"
                            disabled={createChallengeMutation.isPending || updateChallengeMutation.isPending}
                            data-testid="button-save-challenge"
                          >
                            {editingChallenge ? "Uložit" : "Vytvořit"}
                          </Button>
                        </DialogFooter>
                      </form>
                    </Form>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {challengesLoading ? (
                  <div className="text-center py-8">Načítání výzev...</div>
                ) : (
                  <div className="space-y-4">
                    {/* Bulk actions toolbar */}
                    <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between border-b pb-4">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={selectedChallenges.length === challenges.length && challenges.length > 0}
                          onCheckedChange={(checked) =>
                            checked ? selectAllChallenges() : clearChallengeSelection()
                          }
                          data-testid="checkbox-select-all-challenges"
                        />
                        <span className="text-sm text-muted-foreground">
                          {selectedChallenges.length > 0
                            ? `Vybráno: ${selectedChallenges.length}`
                            : 'Vybrat vše'
                          }
                        </span>
                      </div>

                      {selectedChallenges.length > 0 && (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={clearChallengeSelection}
                            data-testid="button-clear-selection"
                          >
                            Zrušit výběr
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={handleBulkDeleteChallenges}
                            disabled={bulkDeleteChallengesMutation.isPending}
                            data-testid="button-bulk-delete-challenges"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Smazat vybrané ({selectedChallenges.length})
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Mobile-optimized challenge cards */}
                    <div className="block md:hidden space-y-3">
                      {challenges.map((challenge) => (
                        <Card key={challenge.id} className="p-4">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <Checkbox
                                checked={selectedChallenges.includes(challenge.id)}
                                onCheckedChange={() => toggleChallengeSelection(challenge.id)}
                                data-testid={`checkbox-challenge-${challenge.id}`}
                              />
                              <div className="flex-1 min-w-0">
                                <h4 className="font-medium text-sm truncate">{challenge.title}</h4>
                                <p className="text-xs text-gray-500 mt-1 line-clamp-2">{challenge.description}</p>
                              </div>
                            </div>
                            <Badge variant={challenge.isActive ? "default" : "secondary"} className="text-xs">
                              {challenge.isActive ? "🔓" : "🔒"}
                            </Badge>
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="text-xs text-gray-600">
                              {challenge.targetPhotos} fotka • {challenge.points} bodů
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEdit(challenge)}
                                className="h-8 w-8 p-0"
                                data-testid={`button-edit-${challenge.id}`}
                              >
                                <Edit className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => deleteChallengeMutation.mutate(challenge.id)}
                                disabled={deleteChallengeMutation.isPending}
                                className="h-8 w-8 p-0"
                                data-testid={`button-delete-${challenge.id}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden md:block overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-12"></TableHead>
                            <TableHead>Název</TableHead>
                            <TableHead className="hidden lg:table-cell">Popis</TableHead>
                            <TableHead className="hidden lg:table-cell">Fotky/Body</TableHead>
                            <TableHead>Stav</TableHead>
                            <TableHead>Akce</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {challenges.map((challenge) => (
                            <TableRow key={challenge.id} data-testid={`row-challenge-${challenge.id}`}>
                              <TableCell>
                                <Checkbox
                                  checked={selectedChallenges.includes(challenge.id)}
                                  onCheckedChange={() => toggleChallengeSelection(challenge.id)}
                                  data-testid={`checkbox-challenge-${challenge.id}`}
                                />
                              </TableCell>
                              <TableCell className="font-medium">{challenge.title}</TableCell>
                              <TableCell className="hidden lg:table-cell max-w-xs truncate">
                                {challenge.description}
                              </TableCell>
                              <TableCell className="hidden lg:table-cell">
                                {challenge.targetPhotos} / {challenge.points}b
                              </TableCell>
                              <TableCell>
                                <Badge variant={challenge.isActive ? "default" : "secondary"}>
                                  {challenge.isActive ? "Odemčeno" : "Zamčeno"}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex gap-1">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleEdit(challenge)}
                                    data-testid={`button-edit-${challenge.id}`}
                                  >
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => deleteChallengeMutation.mutate(challenge.id)}
                                    disabled={deleteChallengeMutation.isPending}
                                    data-testid={`button-delete-${challenge.id}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Photos Tab */}
          <TabsContent value="photos">
            <Card>
              <CardHeader>
                <CardTitle>Správa fotek</CardTitle>
                <CardDescription>
                  Prohlížejte a moderujte nahrané fotky
                </CardDescription>
              </CardHeader>
              <CardContent>
                {photosLoading ? (
                  <div className="text-center py-8">Načítání fotek...</div>
                ) : (
                  <div className="space-y-4">
                    {/* Bulk actions toolbar */}
                    <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between border-b pb-4">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={selectedPhotos.length === photos.length && photos.length > 0}
                          onCheckedChange={(checked) =>
                            checked ? selectAllPhotos() : clearPhotoSelection()
                          }
                          data-testid="checkbox-select-all-photos"
                        />
                        <span className="text-sm text-muted-foreground">
                          {selectedPhotos.length > 0
                            ? `Vybráno: ${selectedPhotos.length}`
                            : 'Vybrat vše'
                          }
                        </span>
                      </div>

                      {selectedPhotos.length > 0 && (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={clearPhotoSelection}
                            data-testid="button-clear-photo-selection"
                          >
                            Zrušit výběr
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={handleBulkDeletePhotos}
                            disabled={bulkDeletePhotosMutation.isPending}
                            data-testid="button-bulk-delete-photos"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Smazat vybrané ({selectedPhotos.length})
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Mobile-optimized photo cards */}
                    <div className="block md:hidden space-y-3">
                      {photos.map((photo: any) => (
                        <Card key={photo.id} className="p-4">
                          <div className="flex items-start gap-3 mb-3">
                            <Checkbox
                              checked={selectedPhotos.includes(photo.id)}
                              onCheckedChange={() => togglePhotoSelection(photo.id)}
                              data-testid={`checkbox-photo-${photo.id}`}
                            />
                            <img
                              src={`/uploads/${photo.filename}`}
                              alt="Náhled"
                              className="w-16 h-16 object-cover rounded-lg flex-shrink-0"
                              data-testid={`img-photo-${photo.id}`}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                {photo.isVerified ? (
                                  <CheckCircle className="h-4 w-4 text-green-500" />
                                ) : (
                                  <XCircle className="h-4 w-4 text-red-500" />
                                )}
                                <span className="text-xs font-medium">
                                  {photo.verificationScore}% • {photo.likes} ♥️
                                </span>
                              </div>
                              <p className="text-xs text-gray-600 truncate">
                                {(() => {
                                  const userData = users[photo.uploaderName];
                                  if (userData?.firstName) {
                                    return userData.lastName 
                                      ? `${userData.firstName} ${userData.lastName}` 
                                      : userData.firstName;
                                  }
                                  return photo.uploaderName.split('@')[0];
                                })()}
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                {format(new Date(photo.createdAt), "d.M. HH:mm", { locale: cs })}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="text-xs">
                              {photo.questId ? (
                                <Badge variant="outline" className="text-xs">
                                  {challenges.find((c: QuestChallenge) => c.id === photo.questId)?.title?.substring(0, 15) || "Výzva"}...
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-xs">Galerie</Badge>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  togglePhotoVerificationMutation.mutate({
                                    id: photo.id,
                                    isVerified: !photo.isVerified
                                  })
                                }
                                disabled={togglePhotoVerificationMutation.isPending}
                                className="h-8 w-8 p-0"
                                data-testid={`button-verify-${photo.id}`}
                              >
                                {photo.isVerified ? (
                                  <XCircle className="h-3 w-3" />
                                ) : (
                                  <CheckCircle className="h-3 w-3" />
                                )}
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => deletePhotoMutation.mutate(photo.id)}
                                disabled={deletePhotoMutation.isPending}
                                className="h-8 w-8 p-0"
                                data-testid={`button-delete-photo-${photo.id}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden md:block overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-12"></TableHead>
                            <TableHead>Náhled</TableHead>
                            <TableHead className="hidden lg:table-cell">Od</TableHead>
                            <TableHead className="hidden lg:table-cell">Výzva</TableHead>
                            <TableHead>Ověření</TableHead>
                            <TableHead className="hidden lg:table-cell">Srdíčka</TableHead>
                            <TableHead className="hidden lg:table-cell">Datum</TableHead>
                            <TableHead>Akce</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {photos.map((photo: any) => (
                            <TableRow key={photo.id} data-testid={`row-photo-${photo.id}`}>
                              <TableCell>
                                <Checkbox
                                  checked={selectedPhotos.includes(photo.id)}
                                  onCheckedChange={() => togglePhotoSelection(photo.id)}
                                  data-testid={`checkbox-photo-${photo.id}`}
                                />
                              </TableCell>
                              <TableCell>
                                <img
                                  src={`/uploads/${photo.filename}`}
                                  alt="Náhled"
                                  className="w-12 h-12 lg:w-16 lg:h-16 object-cover rounded"
                                  data-testid={`img-photo-${photo.id}`}
                                />
                              </TableCell>
                              <TableCell className="hidden lg:table-cell">
                                {(() => {
                                  const userData = users[photo.uploaderName];
                                  if (userData?.firstName) {
                                    return userData.lastName 
                                      ? `${userData.firstName} ${userData.lastName}` 
                                      : userData.firstName;
                                  }
                                  return photo.uploaderName.split('@')[0];
                                })()}
                              </TableCell>
                              <TableCell className="hidden lg:table-cell">
                                {photo.questId ? (
                                  <Badge variant="outline">
                                    {challenges.find((c: QuestChallenge) => c.id === photo.questId)?.title || "Neznámá výzva"}
                                  </Badge>
                                ) : (
                                  <Badge variant="secondary">Galerie</Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  {photo.isVerified ? (
                                    <CheckCircle className="h-4 w-4 text-green-500" />
                                  ) : (
                                    <XCircle className="h-4 w-4 text-red-500" />
                                  )}
                                  <span className="text-sm hidden lg:inline">
                                    {photo.verificationScore}%
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="hidden lg:table-cell">
                                <div className="flex items-center gap-1">
                                  <Heart className="h-4 w-4" />
                                  {photo.likes}
                                </div>
                              </TableCell>
                              <TableCell className="hidden lg:table-cell">
                                {format(new Date(photo.createdAt), "d.M.yyyy HH:mm", { locale: cs })}
                              </TableCell>
                              <TableCell>
                                <div className="flex gap-1">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      togglePhotoVerificationMutation.mutate({
                                        id: photo.id,
                                        isVerified: !photo.isVerified
                                      })
                                    }
                                    disabled={togglePhotoVerificationMutation.isPending}
                                    data-testid={`button-verify-${photo.id}`}
                                  >
                                    {photo.isVerified ? (
                                      <XCircle className="h-4 w-4" />
                                    ) : (
                                      <CheckCircle className="h-4 w-4" />
                                    )}
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => deletePhotoMutation.mutate(photo.id)}
                                    disabled={deletePhotoMutation.isPending}
                                    data-testid={`button-delete-photo-${photo.id}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Progress Tab */}
          <TabsContent value="progress">
            <Card>
              <CardHeader>
                <CardTitle>Pokrok uživatelů</CardTitle>
                <CardDescription>
                  Sledujte pokrok hostů ve výzvách
                </CardDescription>
              </CardHeader>
              <CardContent>
                {progressLoading ? (
                  <div className="text-center py-8">Načítání pokroku...</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Účastník</TableHead>
                        <TableHead>Výzva</TableHead>
                        <TableHead>Pokrok</TableHead>
                        <TableHead>Stav</TableHead>
                        <TableHead>Dokončeno</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {progress.map((prog) => {
                        const challenge = challenges.find((c: QuestChallenge) => c.id === prog.questId);
                        return (
                          <TableRow key={prog.id} data-testid={`row-progress-${prog.id}`}>
                            <TableCell>{prog.participantName}</TableCell>
                            <TableCell>{challenge?.title || "Neznámá výzva"}</TableCell>
                            <TableCell>
                              {prog.photosUploaded}/{challenge?.targetPhotos || 0}
                            </TableCell>
                            <TableCell>
                              <Badge variant={prog.isCompleted ? "default" : "secondary"}>
                                {prog.isCompleted ? "Dokončeno" : "Probíhá"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {prog.completedAt
                                ? format(new Date(prog.completedAt), "d.M.yyyy HH:mm", { locale: cs })
                                : "-"
                              }
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* AI Analytics Tab */}
          <TabsContent value="ai-analytics">
            <div className="grid gap-6 md:grid-cols-3">
              {/* AI Automatizace */}
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5" />
                    AI Automatizace
                  </CardTitle>
                  <CardDescription>
                    Automatické procesy a optimalizace
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button
                    onClick={() => fetch('/api/admin/ai-adjust-difficulty', { method: 'POST' })
                      .then(() => toast({ title: "Obtížnost výzev automaticky upravena" }))}
                    className="w-full"
                  >
                    <Settings className="h-4 w-4 mr-2" />
                    Upravit obtížnost výzev
                  </Button>

                  <Button
                    onClick={() => fetch('/api/admin/ai-generate-engagement', { method: 'POST' })
                      .then(() => toast({ title: "Engagement akce vygenerovány" }))}
                    variant="outline"
                    className="w-full"
                  >
                    <Heart className="h-4 w-4 mr-2" />
                    Generovat engagement akce
                  </Button>

                  <Button
                    onClick={() => fetch('/api/admin/ai-moderate-content', { method: 'POST' })
                      .then(() => toast({ title: "Automatická moderace spuštěna" }))}
                    variant="outline"
                    className="w-full"
                  >
                    <Shield className="h-4 w-4 mr-2" />
                    Moderovat obsah
                  </Button>

                  <div className="text-xs text-muted-foreground">
                    🤖 AI automaticky optimalizuje aplikaci na základě chování uživatelů
                  </div>
                </CardContent>
              </Card>

              {/* Dynamic AI Recommendations */}
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Dynamická AI doporučení
                  </CardTitle>
                  <CardDescription>
                    Automatická doporučení v reálném čase
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <DynamicAiRecommendations />
                </CardContent>
              </Card>

              {/* Behavior Analytics */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Eye className="h-5 w-5" />
                    Analýza chování uživatelů
                  </CardTitle>
                  <CardDescription>
                    Sledování aktivit pro zlepšení AI algoritmů
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <BehaviorAnalytics />
                </CardContent>
              </Card>

              {/* AI Learning Insights */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    AI naučené poznatky
                  </CardTitle>
                  <CardDescription>
                    Poznatky získané z analýzy uživatelských preferencí
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <AiInsightsDisplay />
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* System Status Tab */}
          <TabsContent value="system-status" className="space-y-6">
            <div className="flex items-center gap-2 mb-6">
              <Shield className="h-6 w-6" />
              <h2 className="text-2xl font-bold">Systémový status</h2>
            </div>
            <SystemStatus />
          </TabsContent>

          {/* Game Control Tab */}
          <TabsContent value="game-control">
            <div className="grid gap-4 lg:gap-6">
              {/* Enhanced Challenge Control */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg lg:text-xl">
                    <Settings className="h-5 w-5" />
                    Pokročilé ovládání výzev
                  </CardTitle>
                  <CardDescription className="text-sm">
                    Hromadné operace a pokročilá správa výzev
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Basic Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Button
                      onClick={handleActivateAllChallenges}
                      disabled={massControlMutation.isPending}
                      className="h-11 text-sm"
                      data-testid="button-unlock-all"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Odemknout vše
                    </Button>
                    <Button
                      onClick={handleDeactivateAllChallenges}
                      disabled={massControlMutation.isPending}
                      variant="outline"
                      className="h-11 text-sm"
                      data-testid="button-lock-all"
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      Zamknout vše
                    </Button>
                  </div>

                  {/* Difficulty-based Controls */}
                  <div className="space-y-3">
                    <Label className="text-sm font-medium">Ovládání podle obtížnosti</Label>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                      <Button
                        onClick={() => handleToggleChallengesByDifficulty('easy')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                        data-testid="button-toggle-easy"
                      >
                        🟢 Lehké
                        <br />
                        <span className="text-[10px] opacity-70">≤12b</span>
                      </Button>
                      <Button
                        onClick={() => handleToggleChallengesByDifficulty('medium')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                        data-testid="button-toggle-medium"
                      >
                        🟡 Střední
                        <br />
                        <span className="text-[10px] opacity-70">13-18b</span>
                      </Button>
                      <Button
                        onClick={() => handleToggleChallengesByDifficulty('hard')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                        data-testid="button-toggle-hard"
                      >
                        🟠 Těžké
                        <br />
                        <span className="text-[10px] opacity-70">19-22b</span>
                      </Button>
                      <Button
                        onClick={() => handleToggleChallengesByDifficulty('expert')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                        data-testid="button-toggle-expert"
                      >
                        🔴 Expert
                        <br />
                        <span className="text-[10px] opacity-70">&gt;22b</span>
                      </Button>
                    </div>
                  </div>

                  {/* Time-based Controls */}
                  <div className="space-y-3">
                    <Label className="text-sm font-medium">Časové plánování</Label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Button
                        onClick={() => handleScheduleUnlock('morning')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                      >
                        🌅 Ráno
                        <br />
                        <span className="text-[10px] opacity-70">8:00</span>
                      </Button>
                      <Button
                        onClick={() => handleScheduleUnlock('evening')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                      >
                        🌆 Večer
                        <br />
                        <span className="text-[10px] opacity-70">18:00</span>
                      </Button>
                      <Button
                        onClick={() => handleScheduleUnlock('ceremony')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                      >
                        💍 Obřad
                        <br />
                        <span className="text-[10px] opacity-70">14:00</span>
                      </Button>
                    </div>
                  </div>

                  {/* Category-based Controls */}
                  <div className="space-y-3">
                    <Label className="text-sm font-medium">Kategorie výzev</Label>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                      <Button
                        onClick={() => handleToggleChallengesByCategory('přípravy')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                      >
                        💄 Přípravy
                      </Button>
                      <Button
                        onClick={() => handleToggleChallengesByCategory('obřad')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                      >
                        💒 Obřad
                      </Button>
                      <Button
                        onClick={() => handleToggleChallengesByCategory('oslava')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                      >
                        🎉 Oslava
                      </Button>
                      <Button
                        onClick={() => handleToggleChallengesByCategory('foto')}
                        variant="outline"
                        size="sm"
                        className="text-xs h-9"
                      >
                        📸 Foto
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Game Statistics & Controls */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Trophy className="h-5 w-5" />
                    Statistiky hry
                  </CardTitle>
                  <CardDescription>
                    Přehled aktivity a quick akce
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="text-center p-3 bg-green-50 rounded-lg">
                      <div className="text-lg font-bold text-green-600">
                        {challenges.filter((c: QuestChallenge) => c.isActive).length}
                      </div>
                      <div className="text-green-700">Odemčených výzev</div>
                    </div>
                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                      <div className="text-lg font-bold text-blue-600">
                        {photos.length}
                      </div>
                      <div className="text-blue-700">Celkem fotek</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Button
                      onClick={handleResetAllProgress}
                      disabled={resetProgressMutation.isPending}
                      variant="destructive"
                      size="sm"
                      className="w-full"
                      data-testid="button-reset-progress"
                    >
                      <RotateCcw className="h-4 w-4 mr-2" />
                      {resetProgressMutation.isPending ? "Resetuji..." : "Resetovat pokrok"}
                    </Button>

                    <Button
                      onClick={handleExportData}
                      variant="outline"
                      size="sm"
                      className="w-full"
                      data-testid="button-export-data"
                    >
                      <Shield className="h-4 w-4 mr-2" />
                      Export dat
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Photo Management */}
              <Card className="md:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Camera className="h-5 w-5" />
                    Hromadná správa fotek
                  </CardTitle>
                  <CardDescription>
                    Operace s více fotkami najednou
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        checked={photos.length > 0 && selectedPhotos.length === photos.length}
                        onCheckedChange={handleSelectAllPhotos}
                        data-testid="checkbox-select-all-photos"
                      />
                      <span className="text-sm text-muted-foreground">
                        {selectedPhotos.length > 0
                          ? `Vybráno: ${selectedPhotos.length} fotek`
                          : 'Vybrat všechny fotky'
                        }
                      </span>
                    </div>

                    {selectedPhotos.length > 0 && (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={clearPhotoSelection}
                          data-testid="button-clear-photo-selection"
                        >
                          Zrušit výběr
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleBulkVerifyPhotos}
                          disabled={bulkVerifyPhotosMutation.isPending}
                          data-testid="button-bulk-verify"
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Schválit vybrané ({selectedPhotos.length})
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={handleBulkDeletePhotos}
                          disabled={bulkDeletePhotosMutation.isPending}
                          data-testid="button-bulk-delete-photos"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Smazat vybrané ({selectedPhotos.length})
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="text-xs text-muted-foreground">
                    Pro výběr jednotlivých fotek použijte checkboxy v záložce "Fotky"
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Story Management Tab */}
          <TabsContent value="story">
            <ContentManagementStory />
          </TabsContent>

          {/* Timeline Management Tab */}
          <TabsContent value="timeline">
            <ContentManagementTimeline />
          </TabsContent>

          {/* Menu Management Tab */}
          <TabsContent value="menu">
            <ContentManagementMenu />
          </TabsContent>

          {/* Music Tab */}
          <TabsContent value="music">
            <ContentManagementMusic />
          </TabsContent>

          {/* Wedding Details Tab */}
          <TabsContent value="wedding-details">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Svatební detaily
                </CardTitle>
                <CardDescription>
                  Upravte základní informace o svatbě
                </CardDescription>
              </CardHeader>
              <CardContent>
                {weddingDetailsLoading ? (
                  <div className="text-center py-8">Načítání svatebních detailů...</div>
                ) : (
                  <Form {...weddingForm}>
                    <form onSubmit={weddingForm.handleSubmit(onWeddingDetailsSubmit)} className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField
                          control={weddingForm.control}
                          name="weddingDate"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Datum svatby</FormLabel>
                              <FormControl>
                                <Input type="date" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={weddingForm.control}
                          name="ceremonyTime"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Čas obřadu</FormLabel>
                              <FormControl>
                                <Input type="time" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={weddingForm.control}
                          name="groomName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Jméno ženicha</FormLabel>
                              <FormControl>
                                <Input placeholder="Zbyněk" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={weddingForm.control}
                          name="brideName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Jméno nevěsty</FormLabel>
                              <FormControl>
                                <Input placeholder="Marcela" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={weddingForm.control}
                          name="venue"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Místo konání</FormLabel>
                              <FormControl>
                                <Input placeholder="Stará Pošta, Kovalovice 109" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={weddingForm.control}
                          name="venueAddress"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Adresa místa konání</FormLabel>
                              <FormControl>
                                <Input placeholder="Kovalovice 109, 664 07 Kovalovice" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={weddingForm.control}
                          name="contactEmail"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Kontaktní e-mail</FormLabel>
                              <FormControl>
                                <Input type="email" placeholder="email@example.com" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={weddingForm.control}
                          name="contactPhone"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Kontaktní telefon</FormLabel>
                              <FormControl>
                                <Input type="tel" placeholder="+420 123 456 789" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={weddingForm.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Popis svatby</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Srdečně Vás zveme na naši svatbu..." 
                                className="min-h-[100px]"
                                {...field} 
                              />
                            </FormControl>
                            <FormDescription>
                              Krátký popis který se zobrazí na hlavní stránce
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField
                          control={weddingForm.control}
                          name="mapyUrl"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Odkaz na Mapy.cz</FormLabel>
                              <FormControl>
                                <Input 
                                  type="url" 
                                  placeholder="https://mapy.cz/s/..." 
                                  {...field} 
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={weddingForm.control}
                          name="googleMapsUrl"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Odkaz na Google Maps</FormLabel>
                              <FormControl>
                                <Input 
                                  type="url" 
                                  placeholder="https://maps.google.com/..." 
                                  {...field} 
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={weddingForm.control}
                        name="dressCode"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Dress code</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Elegantní, formální oblečení..." 
                                className="min-h-[80px]"
                                {...field} 
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={weddingForm.control}
                        name="specialInstructions"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Speciální pokyny</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Důležité informace pro hosty..." 
                                className="min-h-[80px]"
                                {...field} 
                              />
                            </FormControl>
                            <FormDescription>
                              Speciální pokyny nebo informace pro hosty
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="flex justify-end space-x-4">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => weddingForm.reset()}
                        >
                          Zrušit změny
                        </Button>
                        <Button
                          type="submit"
                          disabled={updateWeddingDetailsMutation.isPending}
                        >
                          {updateWeddingDetailsMutation.isPending ? "Ukládám..." : "Uložit změny"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Storage Tab */}
          <TabsContent value="storage" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Monitoring úložiště
                </CardTitle>
                <CardDescription>
                  Přehled využití úložného prostoru aplikace
                </CardDescription>
              </CardHeader>
              <CardContent>
                {storageLoading ? (
                  <div className="text-center py-8">
                    <div className="text-muted-foreground">Načítání informací o úložišti...</div>
                  </div>
                ) : storageInfo ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <Card>
                        <CardContent className="p-4">
                          <div className="text-center">
                            <div className="text-2xl font-bold text-blue-600">
                              {(storageInfo.uploadsSize / 1024 / 1024).toFixed(1)} MB
                            </div>
                            <div className="text-sm text-muted-foreground">Uploads složka</div>
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="p-4">
                          <div className="text-center">
                            <div className="text-2xl font-bold text-green-600">
                              {storageInfo.totalFiles}
                            </div>
                            <div className="text-sm text-muted-foreground">Celkem souborů</div>
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="p-4">
                          <div className="text-center">
                            <div className="text-2xl font-bold text-purple-600">
                              {(storageInfo.averageFileSize / 1024).toFixed(1)} KB
                            </div>
                            <div className="text-sm text-muted-foreground">Průměrná velikost</div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Využití uploads složky:</span>
                        <span>{(storageInfo.uploadsSize / 1024 / 1024).toFixed(1)} MB</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-600 h-2 rounded-full" 
                          style={{ width: `${Math.min((storageInfo.uploadsSize / (100 * 1024 * 1024)) * 100, 100)}%` }}
                        ></div>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Orientační využití (max. 100 MB pro optimální výkon)
                      </div>
                    </div>

                    {storageInfo.largestFiles && storageInfo.largestFiles.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="font-medium">Největší soubory:</h4>
                        <div className="space-y-1">
                          {storageInfo.largestFiles.slice(0, 5).map((file: any, index: number) => (
                            <div key={index} className="flex justify-between text-xs">
                              <span className="truncate">{file.name}</span>
                              <span>{(file.size / 1024).toFixed(1)} KB</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 text-red-500">
                    Chyba při načítání dat o úložišti. Zkuste obnovit stránku.
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

        </Tabs>

        {/* Performance Monitoring */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-2xl font-bold text-charcoal mb-6">Monitor výkonu</h2>
          <PerformanceMonitor />
        </div>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <AuthErrorBoundary
      onAuthError={(error) => {
        console.error('Admin page auth error:', error);
      }}
    >
      <AdminAccessControl>
        <DatabaseErrorBoundary
          onRetry={() => {
            window.location.reload();
          }}
          retryText="Obnovit administraci"
        >
          <AdminPageContent />
        </DatabaseErrorBoundary>
      </AdminAccessControl>
    </AuthErrorBoundary>
  );
}