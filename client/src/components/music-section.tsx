
import { Music, Send } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { motion } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import type { MusicSection as MusicSectionType, MusicRequest } from "@shared/schema";

export default function MusicSection() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [songTitle, setSongTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [requesterName, setRequesterName] = useState("");
  const [message, setMessage] = useState("");

  // Fetch music sections from database
  const { data: musicSections = [], isLoading, error } = useQuery<MusicSectionType[]>({
    queryKey: ["/api/music-sections"],
  });

  // Fetch approved music requests
  const { data: musicRequests = [] } = useQuery<MusicRequest[]>({
    queryKey: ["/api/music-requests"],
  });

  // Mutation for creating music request
  const createRequestMutation = useMutation({
    mutationFn: (data: {
      songTitle: string;
      artist?: string;
      requesterName?: string;
      message?: string;
    }) =>
      apiRequest("/api/music-requests", {
        method: "POST",
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' }
      }),
    onSuccess: () => {
      toast({ 
        title: "Úspěch", 
        description: "Vaše hudební přání bylo odesláno! Děkujeme." 
      });
      setSongTitle("");
      setArtist("");
      setRequesterName("");
      setMessage("");
      queryClient.invalidateQueries({ queryKey: ["/api/music-requests"] });
    },
    onError: (error: any) => {
      toast({
        title: "Chyba",
        description: error.message || "Nepodařilo se odeslat hudební přání",
        variant: "destructive"
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!songTitle.trim()) {
      toast({
        title: "Chyba",
        description: "Prosím zadejte název písničky",
        variant: "destructive"
      });
      return;
    }
    
    createRequestMutation.mutate({
      songTitle: songTitle.trim(),
      artist: artist.trim() || undefined,
      requesterName: requesterName.trim() || undefined,
      message: message.trim() || undefined,
    });
  };

  // Group music sections by category for display
  const groupedSections = musicSections.reduce((acc, section) => {
    if (!section.isActive) return acc;
    if (!acc[section.category]) {
      acc[section.category] = [];
    }
    acc[section.category].push(section);
    return acc;
  }, {} as Record<string, MusicSectionType[]>);

  // Category labels
  const categoryLabels = {
    ceremony: "Obřad",
    reception: "Hostina", 
    evening_party: "Večerní zábava"
  };

  return (
    <section id="music" className="py-20 bg-gradient-to-br from-sage via-cream to-romantic">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="font-display text-4xl md:text-5xl font-bold text-charcoal mb-4">
            Hudba a zábava <span className="heart-decoration">🎵</span>
          </h2>
          <p className="text-lg text-charcoal/70 max-w-3xl mx-auto mb-8">
            Hudební doprovod pro nezapomenutelné okamžiky
          </p>
        </motion.div>

        {/* Hudba */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-16"
        >
          <Card className="bg-white/20 backdrop-blur-md rounded-3xl shadow-xl border border-white/20">
            <CardContent className="p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-romantic/20 rounded-full">
                  <Music className="text-romantic" size={24} />
                </div>
                <h3 className="font-display text-2xl font-bold text-charcoal">Hudební program</h3>
              </div>

              {isLoading ? (
                <div className="text-center py-8">
                  <div className="text-lg text-charcoal/70">Načítání hudebního programu...</div>
                </div>
              ) : error ? (
                <div className="text-center py-8">
                  <div className="text-lg text-red-600">Chyba při načítání hudby</div>
                  <div className="text-sm text-charcoal/60 mt-2">Zkuste obnovit stránku</div>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-8">
                  <div>
                    <h4 className="font-semibold text-charcoal mb-4">Program</h4>
                    <div className="space-y-3">
                      {Object.entries(categoryLabels).map(([category, label]) => {
                        const sections = groupedSections[category]?.sort((a, b) => a.orderIndex - b.orderIndex) || [];
                        
                        if (sections.length === 0) {
                          return (
                            <div key={category} className="p-3 bg-white/30 rounded-lg">
                              <p className="font-medium text-charcoal">{label}</p>
                              <p className="text-charcoal/70 text-sm">Údaje budou doplněny později</p>
                            </div>
                          );
                        }

                        return sections.map(section => (
                          <div key={section.id} className="p-3 bg-white/30 rounded-lg">
                            <p className="font-medium text-charcoal">{section.title}</p>
                            <p className="text-charcoal/70 text-sm">{section.description}</p>
                          </div>
                        ));
                      })}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-charcoal mb-4">Hudební přání</h4>
                    <p className="text-charcoal/70 mb-4">
                      Máte oblíbenou písničku, při které se radi bavíte? Napište nám ji sem.
                    </p>
                    
                    {/* Formulář pro hudební přání */}
                    <form onSubmit={handleSubmit} className="space-y-3 mb-6">
                      <div>
                        <Input
                          placeholder="Název písničky *"
                          value={songTitle}
                          onChange={(e) => setSongTitle(e.target.value)}
                          className="bg-white/50 border-white/20"
                          required
                        />
                      </div>
                      <div>
                        <Input
                          placeholder="Interpret"
                          value={artist}
                          onChange={(e) => setArtist(e.target.value)}
                          className="bg-white/50 border-white/20"
                        />
                      </div>
                      <div>
                        <Input
                          placeholder="Vaše jméno"
                          value={requesterName}
                          onChange={(e) => setRequesterName(e.target.value)}
                          className="bg-white/50 border-white/20"
                        />
                      </div>
                      <div>
                        <Textarea
                          placeholder="Zpráva nebo důvod, proč si tuto písničku přejete..."
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          className="bg-white/50 border-white/20 min-h-[60px]"
                        />
                      </div>
                      <Button
                        type="submit"
                        disabled={createRequestMutation.isPending}
                        className="bg-romantic hover:bg-romantic/90 text-white"
                      >
                        <Send className="h-4 w-4 mr-2" />
                        {createRequestMutation.isPending ? "Odesílám..." : "Odeslat přání"}
                      </Button>
                    </form>

                    {/* Zobrazení schválených přání */}
                    {musicRequests.filter(req => req.isApproved).length > 0 && (
                      <div className="mb-4">
                        <h5 className="font-medium text-charcoal mb-2">Přání od hostů:</h5>
                        <div className="space-y-2">
                          {musicRequests.filter(req => req.isApproved).map((request) => (
                            <div key={request.id} className="p-3 bg-white/30 rounded-lg text-sm">
                              <div className="font-medium text-charcoal">
                                {request.songTitle}
                                {request.artist && <span className="text-charcoal/70"> - {request.artist}</span>}
                              </div>
                              {request.requesterName && (
                                <div className="text-charcoal/60 text-xs">od {request.requesterName}</div>
                              )}
                              {request.message && (
                                <div className="text-charcoal/70 text-xs italic mt-1">"{request.message}"</div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    <div className="p-4 bg-white/30 rounded-lg">
                      <p className="text-charcoal/70 text-sm italic">
                        "Hudba spojuje srdce a vytváří nezapomenutelné okamžiky. 
                        Těšíme se, až si s vámi zatancujeme!"
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}
