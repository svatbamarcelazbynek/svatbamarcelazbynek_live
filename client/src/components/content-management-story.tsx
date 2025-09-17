
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Heart, Star, MapPin, Camera, Sparkles, Plus, Edit, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const iconOptions = [
  { value: "Heart", label: "❤️ Srdce", icon: Heart },
  { value: "Star", label: "⭐ Hvězda", icon: Star },
  { value: "MapPin", label: "📍 Místo", icon: MapPin },
  { value: "Camera", label: "📸 Fotoaparát", icon: Camera },
  { value: "Sparkles", label: "✨ Jiskřičky", icon: Sparkles },
];

const storyMilestoneSchema = z.object({
  year: z.string().min(1, "Rok je povinný"),
  title: z.string().min(1, "Název je povinný"),
  description: z.string().min(1, "Popis je povinný"),
  location: z.string().optional(),
  highlight: z.boolean(),
  iconName: z.string(),
  orderIndex: z.number().min(0),
});

type StoryMilestoneFormData = z.infer<typeof storyMilestoneSchema>;

interface StoryMilestone {
  id: string;
  year: string;
  title: string;
  description: string;
  location?: string;
  highlight: boolean;
  iconName: string;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}

export default function ContentManagementStory() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingMilestone, setEditingMilestone] = useState<StoryMilestone | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Fetch story milestones
  const { data: milestones = [], isLoading } = useQuery<StoryMilestone[]>({
    queryKey: ["/api/story-milestones"],
    queryFn: () => apiRequest("/api/story-milestones"),
  });

  // Form setup
  const form = useForm<StoryMilestoneFormData>({
    resolver: zodResolver(storyMilestoneSchema),
    defaultValues: {
      year: new Date().getFullYear().toString(),
      title: "",
      description: "",
      location: "",
      highlight: false,
      iconName: "Heart",
      orderIndex: 0,
    },
  });

  // Mutations
  const createMilestoneMutation = useMutation({
    mutationFn: (data: StoryMilestoneFormData) =>
      apiRequest("/api/admin/story-milestones", {
        method: "POST",
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/story-milestones"] });
      toast({ title: "Úspěch", description: "Milník příběhu byl vytvořen" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se vytvořit milník příběhu",
        variant: "destructive"
      });
    },
  });

  const updateMilestoneMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: StoryMilestoneFormData }) =>
      apiRequest(`/api/admin/story-milestones/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/story-milestones"] });
      toast({ title: "Úspěch", description: "Milník příběhu byl aktualizován" });
      setIsDialogOpen(false);
      setEditingMilestone(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se aktualizovat milník příběhu",
        variant: "destructive"
      });
    },
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/admin/story-milestones/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/story-milestones"] });
      toast({ title: "Úspěch", description: "Milník příběhu byl smazán" });
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se smazat milník příběhu",
        variant: "destructive"
      });
    },
  });

  const onSubmit = (data: StoryMilestoneFormData) => {
    if (editingMilestone) {
      updateMilestoneMutation.mutate({ id: editingMilestone.id, data });
    } else {
      createMilestoneMutation.mutate(data);
    }
  };

  const handleEdit = (milestone: StoryMilestone) => {
    setEditingMilestone(milestone);
    form.setValue("year", milestone.year);
    form.setValue("title", milestone.title);
    form.setValue("description", milestone.description);
    form.setValue("location", milestone.location || "");
    form.setValue("highlight", milestone.highlight);
    form.setValue("iconName", milestone.iconName);
    form.setValue("orderIndex", milestone.orderIndex);
    setIsDialogOpen(true);
  };

  const handleNew = () => {
    setEditingMilestone(null);
    form.reset({
      year: new Date().getFullYear().toString(),
      title: "",
      description: "",
      location: "",
      highlight: false,
      iconName: "Heart",
      orderIndex: milestones.length,
    });
    setIsDialogOpen(true);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Heart className="h-5 w-5" />
            Správa příběhu
          </CardTitle>
          <CardDescription>
            Upravujte milníky vašeho příběhu lásky
          </CardDescription>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleNew}>
              <Plus className="h-4 w-4 mr-2" />
              Nový milník
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>
                {editingMilestone ? "Upravit milník" : "Nový milník příběhu"}
              </DialogTitle>
              <DialogDescription>
                {editingMilestone ? "Upravte existující milník vašeho příběhu" : "Přidejte nový milník do vašeho příběhu"}
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="year"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Rok</FormLabel>
                        <FormControl>
                          <Input placeholder="2024" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="orderIndex"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Pořadí</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            {...field}
                            onChange={e => field.onChange(parseInt(e.target.value) || 0)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Název</FormLabel>
                      <FormControl>
                        <Input placeholder="Název milníku" {...field} />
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
                        <Textarea placeholder="Popis milníku" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Místo (volitelné)</FormLabel>
                      <FormControl>
                        <Input placeholder="Praha, Brno..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="iconName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Ikona</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {iconOptions.map((option) => (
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
                    name="highlight"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Zvýraznit</FormLabel>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <DialogFooter>
                  <Button
                    type="submit"
                    disabled={createMilestoneMutation.isPending || updateMilestoneMutation.isPending}
                  >
                    {editingMilestone ? "Uložit" : "Vytvořit"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8">Načítání příběhu...</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pořadí</TableHead>
                <TableHead>Rok</TableHead>
                <TableHead>Název</TableHead>
                <TableHead className="hidden lg:table-cell">Místo</TableHead>
                <TableHead>Stav</TableHead>
                <TableHead>Akce</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {milestones
                .sort((a, b) => a.orderIndex - b.orderIndex)
                .map((milestone) => (
                <TableRow key={milestone.id}>
                  <TableCell>{milestone.orderIndex}</TableCell>
                  <TableCell>{milestone.year}</TableCell>
                  <TableCell className="font-medium">{milestone.title}</TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {milestone.location || "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={milestone.highlight ? "default" : "secondary"}>
                      {milestone.highlight ? "Zvýrazněno" : "Normální"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(milestone)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (confirm('Opravdu chcete smazat tento milník?')) {
                            deleteMilestoneMutation.mutate(milestone.id);
                          }
                        }}
                        disabled={deleteMilestoneMutation.isPending}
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
      </CardContent>
    </Card>
  );
}
