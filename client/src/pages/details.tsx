import { useEffect } from "react";
import WeddingDetails from "@/components/wedding-details";
import WeddingTimeline from "@/components/wedding-timeline";
import OurStory from "@/components/our-story";
import VenueSection from "@/components/venue-section";
import MenuSection from "@/components/menu-section";
import MusicSection from "@/components/music-section";
import { Heart, Clock, MapPin, Utensils, Music } from "lucide-react"; // Assuming these icons are available

export default function DetailsPage() {
  // Ensure page loads at top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const sections = [
    { id: "ceremony", title: "Obřad", icon: Heart },
    { id: "story", title: "Náš příběh", icon: Heart },
    { id: "timeline", title: "Program", icon: Clock },
    { id: "venue", title: "Místo", icon: MapPin },
    { id: "menu", title: "Menu", icon: Utensils },
    { id: "music", title: "Hudba", icon: Music },
  ];

  return (
    <div className="min-h-screen bg-cream">
      {/* Navigation Bar */}
      <nav className="sticky top-0 z-50 bg-blush/80 backdrop-blur-sm py-4 shadow-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-center space-x-6">
          {sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="flex items-center text-charcoal hover:text-gold transition-colors duration-300 font-sans text-lg font-medium group"
            >
              {/* <section.icon className="h-5 w-5 mr-1 group-hover:scale-110 transition-transform duration-200" /> */}
              {section.title}
            </a>
          ))}
        </div>
      </nav>

      {/* Svatební obřad - hlavní sekce detaily */}
      <section id="ceremony" className="pt-20"> {/* Added padding to account for sticky nav */}
        <WeddingDetails />
      </section>

      {/* Náš příběh */}
      <section id="story" className="py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <OurStory />
        </div>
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

      {/* Menu */}
      <section id="menu" className="py-16 bg-gradient-to-br from-blush via-cream to-blush">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <MenuSection />
        </div>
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