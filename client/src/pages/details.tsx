import { useEffect } from "react";
import WeddingDetails from "@/components/wedding-details";
import WeddingTimeline from "@/components/wedding-timeline";
import OurStory from "@/components/our-story";
import VenueSection from "@/components/venue-section";
import MenuSection from "@/components/menu-section";
import MusicSection from "@/components/music-section";
import { Button } from "@/components/ui/button";
import { Edit, Eye } from "lucide-react";
import ContentManagementStory from "@/components/admin/content-management-story";
import ContentManagementMenu from "@/components/admin/content-management-menu";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";

export default function DetailsPage() {
  const { user } = useAuth();
  const [editMode, setEditMode] = useState(null); // 'story' or 'menu'

  // Ensure page loads at top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-cream">


      {/* Svatební obřad - hlavní sekce detaily */}
      <section id="ceremony" className="pt-20"> {/* Added padding to account for sticky nav */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="text-center mb-16">
            <h2 className="font-display text-4xl md:text-5xl font-bold text-charcoal mb-4">
              Svatební obřad <span className="heart-decoration">💒</span>
            </h2>
            <p className="text-lg text-charcoal/70 max-w-3xl mx-auto mb-8">
              Srdečně vás zveme na naši svatbu, kde oslavíme začátek našeho společného života. 
              Připojte se k nám v tento výjimečný den plný lásky, radosti a nezapomenutelných okamžiků.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8 lg:gap-12 items-center">
            <div className="space-y-6">
              <div className="bg-white/20 backdrop-blur-md rounded-3xl p-8 shadow-xl border border-white/20">
                <h3 className="font-display text-2xl font-bold text-charcoal mb-4">
                  Detaily obřadu
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-gold rounded-full"></div>
                    <span className="text-charcoal"><strong>Datum:</strong> 11. října 2025</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-gold rounded-full"></div>
                    <span className="text-charcoal"><strong>Čas:</strong> 14:00</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-gold rounded-full"></div>
                    <span className="text-charcoal"><strong>Místo:</strong> Stará Pošta, Kovalovice</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-gold rounded-full"></div>
                    <span className="text-charcoal"><strong>Dress code:</strong> Elegantní</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-white/20 backdrop-blur-md rounded-3xl p-8 shadow-xl border border-white/20">
                <h3 className="font-display text-2xl font-bold text-charcoal mb-4">
                  Program dne
                </h3>
                <div className="space-y-3">
                  <div className="border-l-2 border-gold pl-4">
                    <p className="font-semibold text-charcoal">14:00 - Svatební obřad</p>
                    <p className="text-charcoal/70 text-sm">Oficiální část s výměnou snubních prstenů</p>
                  </div>
                  <div className="border-l-2 border-gold pl-4">
                    <p className="font-semibold text-charcoal">15:00 - Fotografování</p>
                    <p className="text-charcoal/70 text-sm">Společné foto s hosty a rodinné fotky</p>
                  </div>
                  <div className="border-l-2 border-gold pl-4">
                    <p className="font-semibold text-charcoal">16:00 - Svatební hostina</p>
                    <p className="text-charcoal/70 text-sm">Slavnostní oběd a přípitek</p>
                  </div>
                  <div className="border-l-2 border-gold pl-4">
                    <p className="font-semibold text-charcoal">19:00 - Večerní oslava</p>
                    <p className="text-charcoal/70 text-sm">Hudba, tanec a zábava do pozdních hodin</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Story Section with Edit Option */}
      <section id="story" className="relative">
        {user?.isAdmin && (
          <div className="absolute top-4 right-4 z-10">
            <Button
              onClick={() => setEditMode(editMode === 'story' ? null : 'story')}
              variant={editMode === 'story' ? 'default' : 'outline'}
              size="sm"
              className="bg-white/80 backdrop-blur-sm"
            >
              {editMode === 'story' ? (
                <>
                  <Eye className="h-4 w-4 mr-2" />
                  Náhled
                </>
              ) : (
                <>
                  <Edit className="h-4 w-4 mr-2" />
                  Upravit příběh
                </>
              )}
            </Button>
          </div>
        )}

        {editMode === 'story' && user?.isAdmin ? (
          <div className="py-20 bg-gray-50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <ContentManagementStory />
            </div>
          </div>
        ) : (
          <OurStory />
        )}
      </section>

      {/* Wedding Timeline - Program */}
      <section id="timeline" className="py-16 bg-gradient-to-br from-cream via-blush to-cream">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <WeddingTimeline />
        </div>
      </section>

      {/* Místo konání */}
      <section id="venue" className="py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <VenueSection />
        </div>
      </section>

      {/* Menu Section with Edit Option */}
      <section id="menu-section" className="relative py-16 bg-gradient-to-br from-blush via-cream to-blush">
        {user?.isAdmin && (
          <div className="absolute top-4 right-4 z-10">
            <Button
              onClick={() => setEditMode(editMode === 'menu' ? null : 'menu')}
              variant={editMode === 'menu' ? 'default' : 'outline'}
              size="sm"
              className="bg-white/80 backdrop-blur-sm"
            >
              {editMode === 'menu' ? (
                <>
                  <Eye className="h-4 w-4 mr-2" />
                  Náhled
                </>
              ) : (
                <>
                  <Edit className="h-4 w-4 mr-2" />
                  Upravit menu
                </>
              )}
            </Button>
          </div>
        )}

        {editMode === 'menu' && user?.isAdmin ? (
          <div className="py-20 bg-gray-50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <ContentManagementMenu />
            </div>
          </div>
        ) : (
          <MenuSection />
        )}
      </section>

      {/* Hudba */}
      <section id="music" className="py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <MusicSection />
        </div>
      </section>

      {/* Footer */}
      <footer className="romantic-gradient py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="mb-8">
            <h3 className="font-script text-4xl text-charcoal mb-4">
              Marcela <span className="heart-decoration text-5xl">❤️</span> Zbyněk
            </h3>
            <p className="text-charcoal/70 text-lg">11. října 2025 • Kovalovice</p>
          </div>

          <div className="border-t border-gold/20 pt-8">
            <p className="text-charcoal/60">
              Vytvořeno s <span className="heart-decoration">❤️</span> pro náš svatební den
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}