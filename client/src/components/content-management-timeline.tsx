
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
import { Clock, Users, Heart, Camera, Music, Plus, Edit, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const iconOptions = [
  { value: "Clock", label: "🕐 Hodiny", icon: Clock },
  { value: "Users", label: "👥 Lidé", icon: Users },
  { value: "Heart", label: "❤️ Srdce", icon: Heart },
  { value: "Camera", label: "📸 Fotoaparát", icon: Camera },
  { value: "Music", label: "🎵 Hudba", icon: Music },
];

const timelineEventSchema = z.object({
  time: z.string().min(1, "Čas je povinný").regex(/^[0-2][0-9]:[0-5][0-9]$/, "Formát času musí být HH:MM"),
  title: z.string().min(1, "Název je povinný"),
  description: z.string().min(1, "Popis je povinný"),
  location: z.string().optional(),
  iconName: z.string(),
  isActive: z.boolean(),
  isCompleted: z.boolean(),
  orderIndex: z.number().min(0),
});

type TimelineEventFormData = z.infer<typeof timelineEventSchema>;

interface TimelineEvent {
  id: string;
  time: string;
  title: string;
  description: string;
  location?: string;
  iconName: string;
  isActive: boolean;
  isCompleted: boolean;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}

export default function ContentManagementTimeline() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingEvent, setEditingEvent] = useState<TimelineEvent | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Fetch timeline events
  const { data: events = [], isLoading } = useQuery<TimelineEvent[]>({
    queryKey: ["/api/timeline-events"],
    queryFn: () => apiRequest("/api/timeline-events"),
  });

  // Form setup
  const form = useForm<TimelineEventFormData>({
    resolver: zodResolver(timelineEventSchema),
    defaultValues: {
      time: "12:00",
      title: "",
      description: "",
      location: "",
      iconName: "Clock",
      isActive: false,
      isCompleted: false,
      orderIndex: 0,
    },
  });

  // Mutations
  const createEventMutation = useMutation({
    mutationFn: (data: TimelineEventFormData) =>
      apiRequest("/api/admin/timeline-events", {
        method: "POST",
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/timeline-events"] });
      toast({ title: "Úspěch", description: "Událost byla vytvořena" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se vytvořit událost",
        variant: "destructive"
      });
    },
  });

  const updateEventMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: TimelineEventFormData }) =>
      apiRequest(`/api/admin/timeline-events/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/timeline-events"] });
      toast({ title: "Úspěch", description: "Událost byla aktualizována" });
      setIsDialogOpen(false);
      setEditingEvent(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se aktualizovat událost",
        variant: "destructive"
      });
    },
  });

  const deleteEventMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/admin/timeline-events/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/timeline-events"] });
      toast({ title: "Úspěch", description: "Událost byla smazána" });
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se smazat událost",
        variant: "destructive"
      });
    },
  });

  const onSubmit = (data: TimelineEventFormData) => {
    if (editingEvent) {
      updateEventMutation.mutate({ id: editingEvent.id, data });
    } else {
      createEventMutation.mutate(data);
    }
  };

  const handleEdit = (event: TimelineEvent) => {
    setEditingEvent(event);
    form.setValue("time", event.time);
    form.setValue("title", event.title);
    form.setValue("description", event.description);
    form.setValue("location", event.location || "");
    form.setValue("iconName", event.iconName);
    form.setValue("isActive", event.isActive);
    form.setValue("isCompleted", event.isCompleted);
    form.setValue("orderIndex", event.orderIndex);
    setIsDialogOpen(true);
  };

  const handleNew = () => {
    setEditingEvent(null);
    form.reset({
      time: "12:00",
      title: "",
      description: "",
      location: "",
      iconName: "Clock",
      isActive: false,
      isCompleted: false,
      orderIndex: events.length,
    });
    setIsDialogOpen(true);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Správa harmonogramu
          </CardTitle>
          <CardDescription>
            Upravujte program svatebního dne
          </CardDescription>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleNew}>
              <Plus className="h-4 w-4 mr-2" />
              Nová událost
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>
                {editingEvent ? "Upravit událost" : "Nová událost harmonogramu"}
              </DialogTitle>
              <DialogDescription>
                {editingEvent ? "Upravte existující událost" : "Přidejte novou událost do harmonogramu"}
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="time"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Čas</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} />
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
                        <Input placeholder="Název události" {...field} />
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
                        <Textarea placeholder="Popis události" {...field} />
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
                        <Input placeholder="Obřadní síň, Banketní sál..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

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

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Aktivní</FormLabel>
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

                  <FormField
                    control={form.control}
                    name="isCompleted"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Dokončeno</FormLabel>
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
                    disabled={createEventMutation.isPending || updateEventMutation.isPending}
                  >
                    {editingEvent ? "Uložit" : "Vytvořit"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8">Načítání harmonogramu...</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Čas</TableHead>
                <TableHead>Název</TableHead>
                <TableHead className="hidden lg:table-cell">Místo</TableHead>
                <TableHead>Stav</TableHead>
                <TableHead>Akce</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events
                .sort((a, b) => a.orderIndex - b.orderIndex)
                .map((event) => (
                <TableRow key={event.id}>
                  <TableCell className="font-mono">{event.time}</TableCell>
                  <TableCell className="font-medium">{event.title}</TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {event.location || "-"}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      {event.isActive && (
                        <Badge variant="default">Aktivní</Badge>
                      )}
                      {event.isCompleted && (
                        <Badge variant="secondary">Dokončeno</Badge>
                      )}
                      {!event.isActive && !event.isCompleted && (
                        <Badge variant="outline">Čeká</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(event)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (confirm('Opravdu chcete smazat tuto událost?')) {
                            deleteEventMutation.mutate(event.id);
                          }
                        }}
                        disabled={deleteEventMutation.isPending}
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
