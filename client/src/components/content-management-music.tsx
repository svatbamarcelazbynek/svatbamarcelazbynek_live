import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Music, Plus, Edit, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { MusicSection, MusicRequest } from "@shared/schema";

const categoryOptions = [
  { value: "ceremony", label: "🎵 Obřad" },
  { value: "reception", label: "🍽️ Hostina" },
  { value: "evening_party", label: "🎉 Večerní zábava" },
];

const musicSectionSchema = z.object({
  category: z.enum(['ceremony', 'reception', 'evening_party'], {
    errorMap: () => ({ message: "Vyberte platnou kategorii" })
  }),
  title: z.string().min(1, "Název je povinný"),
  description: z.string().min(1, "Popis je povinný"),
  isActive: z.boolean(),
  orderIndex: z.coerce.number().min(0, "Pořadí musí být nezáporné číslo"),
});

type MusicSectionFormData = z.infer<typeof musicSectionSchema>;

export default function ContentManagementMusic() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingSection, setEditingSection] = useState<MusicSection | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Fetch music sections
  const { data: musicSections = [], isLoading } = useQuery<MusicSection[]>({
    queryKey: ["/api/music-sections"],
  });

  // Fetch music requests
  const { data: musicRequests = [] } = useQuery<MusicRequest[]>({
    queryKey: ["/api/music-requests"],
  });

  // Form setup
  const form = useForm<MusicSectionFormData>({
    resolver: zodResolver(musicSectionSchema),
    defaultValues: {
      category: "ceremony",
      title: "",
      description: "",
      isActive: true,
      orderIndex: 0,
    },
  });

  // Mutations
  const createSectionMutation = useMutation({
    mutationFn: (data: MusicSectionFormData) =>
      apiRequest("/api/admin/music-sections", {
        method: "POST",
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/music-sections"] });
      toast({ title: "Úspěch", description: "Hudební sekce byla vytvořena" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se vytvořit hudební sekci",
        variant: "destructive"
      });
    },
  });

  const updateSectionMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: MusicSectionFormData }) =>
      apiRequest(`/api/admin/music-sections/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/music-sections"] });
      toast({ title: "Úspěch", description: "Hudební sekce byla aktualizována" });
      setIsDialogOpen(false);
      setEditingSection(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se aktualizovat hudební sekci",
        variant: "destructive"
      });
    },
  });

  const deleteSectionMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/admin/music-sections/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/music-sections"] });
      toast({ title: "Úspěch", description: "Hudební sekce byla smazána" });
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se smazat hudební sekci",
        variant: "destructive"
      });
    },
  });

  // Music requests mutations
  const approveRequestMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/admin/music-requests/${id}`, {
        method: "PUT",
        body: JSON.stringify({ isApproved: true }),
        headers: { 'Content-Type': 'application/json' }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/music-requests"] });
      toast({ title: "Úspěch", description: "Hudební přání bylo schváleno" });
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se schválit hudební přání",
        variant: "destructive"
      });
    },
  });

  const deleteRequestMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/admin/music-requests/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/music-requests"] });
      toast({ title: "Úspěch", description: "Hudební přání bylo smazáno" });
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se smazat hudební přání",
        variant: "destructive"
      });
    },
  });

  // Handlers
  const handleNew = () => {
    setEditingSection(null);
    form.reset({
      category: "ceremony",
      title: "",
      description: "",
      isActive: true,
      orderIndex: musicSections.length,
    });
    setIsDialogOpen(true);
  };

  const handleEdit = (section: MusicSection) => {
    setEditingSection(section);
    form.reset({
      category: section.category as 'ceremony' | 'reception' | 'evening_party',
      title: section.title,
      description: section.description,
      isActive: section.isActive ?? true,
      orderIndex: section.orderIndex,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    if (window.confirm("Opravdu chcete smazat tuto hudební sekci?")) {
      deleteSectionMutation.mutate(id);
    }
  };

  const handleApproveRequest = (id: string) => {
    approveRequestMutation.mutate(id);
  };

  const handleDeleteRequest = (id: string) => {
    if (window.confirm("Opravdu chcete smazat toto hudební přání?")) {
      deleteRequestMutation.mutate(id);
    }
  };

  const onSubmit = (data: MusicSectionFormData) => {
    if (editingSection) {
      updateSectionMutation.mutate({ id: editingSection.id, data });
    } else {
      createSectionMutation.mutate(data);
    }
  };

  const getCategoryLabel = (category: string) => {
    const option = categoryOptions.find(opt => opt.value === category);
    return option ? option.label : category;
  };

  const sortedSections = [...musicSections].sort((a, b) => a.orderIndex - b.orderIndex);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Načítání hudebních sekcí...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Music className="h-5 w-5" />
            Správa hudby
          </CardTitle>
          <CardDescription>
            Upravte hudební program pro různé části svatby
          </CardDescription>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleNew} data-testid="button-create-music-section">
              <Plus className="h-4 w-4 mr-2" />
              Nová sekce
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>
                {editingSection ? "Upravit hudební sekci" : "Nová hudební sekce"}
              </DialogTitle>
              <DialogDescription>
                {editingSection ? "Upravte existující hudební sekci" : "Vytvořte novou hudební sekci"}
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Kategorie</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-music-category">
                            <SelectValue placeholder="Vyberte kategorii" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categoryOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Název</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Název hudební sekce" 
                          {...field} 
                          data-testid="input-music-title" 
                        />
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
                        <Textarea 
                          placeholder="Popis hudby a atmosféry..." 
                          className="min-h-[80px]"
                          {...field} 
                          data-testid="input-music-description" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="orderIndex"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Pořadí</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="0"
                            {...field}
                            value={field.value || 0}
                            onChange={e => field.onChange(Number(e.target.value) || 0)}
                            data-testid="input-music-order"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                        <div className="space-y-0.5">
                          <FormLabel>Aktivní</FormLabel>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="switch-music-active"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <DialogFooter>
                  <Button type="submit" disabled={createSectionMutation.isPending || updateSectionMutation.isPending}>
                    {editingSection ? "Aktualizovat" : "Vytvořit"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {sortedSections.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            Žádné hudební sekce nebyly vytvořeny
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kategorie</TableHead>
                <TableHead>Název</TableHead>
                <TableHead>Popis</TableHead>
                <TableHead>Pořadí</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Akce</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedSections.map((section) => (
                <TableRow key={section.id}>
                  <TableCell>
                    <Badge variant="outline">
                      {getCategoryLabel(section.category)}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">{section.title}</TableCell>
                  <TableCell className="max-w-xs truncate">{section.description}</TableCell>
                  <TableCell>{section.orderIndex}</TableCell>
                  <TableCell>
                    <Badge variant={section.isActive ? "default" : "secondary"}>
                      {section.isActive ? "Aktivní" : "Neaktivní"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(section)}
                        data-testid={`button-edit-music-${section.id}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(section.id)}
                        data-testid={`button-delete-music-${section.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {/* Hudební přání od hostů */}
        <div className="mt-8">
          <h3 className="text-lg font-semibold mb-4">Hudební přání od hostů</h3>
          {musicRequests.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              Žádná hudební přání nebyla zatím odeslána
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Písničка</TableHead>
                  <TableHead>Interpret</TableHead>
                  <TableHead>Od koho</TableHead>
                  <TableHead>Zpráva</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Akce</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {musicRequests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="font-medium">{request.songTitle}</TableCell>
                    <TableCell>{request.artist || "-"}</TableCell>
                    <TableCell>{request.requesterName || "Anonymní"}</TableCell>
                    <TableCell className="max-w-xs truncate">
                      {request.message || "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={request.isApproved ? "default" : "secondary"}>
                        {request.isApproved ? "Schváleno" : "Čeká na schválení"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {!request.isApproved && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleApproveRequest(request.id)}
                            className="text-green-600 hover:text-green-700"
                          >
                            Schválit
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteRequest(request.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </CardContent>
    </Card>
  );
}