
import { Music } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import type { MusicSection as MusicSectionType } from "@shared/schema";

export default function MusicSection() {
  // Fetch music sections from database
  const { data: musicSections = [], isLoading, error } = useQuery<MusicSectionType[]>({
    queryKey: ["/api/music-sections"],
  });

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
                      Máte oblíbenou písničku, při které se radi bavíte? 
                      Napište nám ji do komentáře na svatební fotografii v galerii!
                    </p>
                    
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
