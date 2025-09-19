import { Calendar, MapPin, Clock, Copy, Share2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { cs } from "date-fns/locale";

export default function WeddingDetails() {
  const { toast } = useToast();

  // Fetch wedding details from API
  const { data: weddingDetails, isLoading, error } = useQuery({
    queryKey: ["/api/wedding-details"],
    queryFn: () => fetch("/api/wedding-details").then(res => res.json()),
    retry: 3,
    retryDelay: 1000,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fallback data if API fails
  const fallbackDetails = {
    id: 'fallback',
    weddingDate: new Date('2025-10-11T12:00:00Z'),
    ceremonyTime: '12:00',
    venue: 'Stará Pošta, Kovalovice 109',
    venueAddress: 'Kovalovice 109, 664 07 Kovalovice',
    groomName: 'Zbyněk',
    brideName: 'Marcela',
    description: 'Srdečně Vás zveme na naši svatbu!',
    mapyUrl: 'https://mapy.cz/s/2bCb8',
    googleMapsUrl: 'https://maps.google.com/?q=Kovalovice+109',
    dressCode: null,
    specialInstructions: null,
    contactEmail: 'marcelazbynek@gmail.com',
    contactPhone: null,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  if (isLoading) {
    return (
      <section id="ceremony" className="py-20 bg-gradient-to-br from-cream via-blush to-cream">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center py-20">
            <div className="text-lg text-charcoal/70">Načítání svatebních detailů...</div>
          </div>
        </div>
      </section>
    );
  }

  // Use fallback data if API fails
  const details = weddingDetails || fallbackDetails;

  // Show loading state if no data yet and still loading
  if (isLoading && !details) {
    return (
      <section id="ceremony" className="py-20 bg-gradient-to-br from-cream via-blush to-cream">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center py-20">
            <div className="text-lg text-charcoal/70">Načítání svatebních detailů...</div>
          </div>
        </div>
      </section>
    );
  }

  const weddingDate = new Date(details.weddingDate);
  const formattedDate = format(weddingDate, 'EEEE, d. MMMM yyyy', { locale: cs });
  
  // Format for all-day events
  const formatDateForAllDay = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  };

  const allDayStartDate = formatDateForAllDay(weddingDate);
  const allDayEndDate = formatDateForAllDay(new Date(weddingDate.getTime() + 24 * 60 * 60 * 1000)); // Next day

  const openGoogleCalendar = () => {
    const eventTitle = `Svatba ${details.brideName} a ${details.groomName}`;
    const eventDescription = `Svatba ve ${details.venue}. Začátek svatebního obřadu ve 12:00.`;
    const eventLocation = details.venueAddress;
    
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(eventTitle)}&dates=${allDayStartDate}/${allDayEndDate}&details=${encodeURIComponent(eventDescription)}&location=${encodeURIComponent(eventLocation)}`;
    window.open(url, '_blank');
  };

  const openAppleCalendar = () => {
    const eventTitle = `Svatba ${details.brideName} a ${details.groomName}`;
    const eventDescription = `Svatba ve ${details.venue}. Začátek svatebního obřadu ve 12:00.`;
    const eventLocation = details.venueAddress;
    
    const icsContent = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nDTSTART;VALUE=DATE:${allDayStartDate}\nDTEND;VALUE=DATE:${allDayEndDate}\nSUMMARY:${eventTitle}\nDESCRIPTION:${eventDescription}\nLOCATION:${eventLocation}\nEND:VEVENT\nEND:VCALENDAR`;
    const blob = new Blob([icsContent], { type: 'text/calendar' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `svatba-${details.brideName.toLowerCase()}-${details.groomName.toLowerCase()}.ics`;
    link.click();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Zkopírováno!",
      description: "Text byl zkopírován do schránky",
    });
  };

  const shareEvent = () => {
    if (navigator.share) {
      navigator.share({
        title: 'Svatba Marcela a Zbyněk',
        text: 'Pozvánka na svatbu Marcely a Zbyňka - 11. října 2025',
        url: window.location.href,
      });
    } else {
      copyToClipboard(window.location.href);
    }
  };

  return (
    <section id="ceremony" className="py-20 bg-gradient-to-br from-cream via-blush to-cream">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="font-display text-4xl md:text-5xl font-bold text-charcoal mb-4">
            Svatební obřad <span className="heart-decoration">💒</span>
          </h2>
          <p className="text-lg text-charcoal/70 max-w-3xl mx-auto mb-8">
            Začátek našeho společného příběhu
          </p>
        </motion.div>

        {/* Obřad */}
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
                  <Calendar className="text-romantic" size={24} />
                </div>
                <h3 className="font-display text-2xl font-bold text-charcoal">Datum, čas a místo</h3>
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Calendar className="text-gold" size={20} />
                    <div>
                      <p className="font-semibold text-charcoal">Datum</p>
                      <p className="text-charcoal/70">{formattedDate}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Clock className="text-gold" size={20} />
                    <div>
                      <p className="font-semibold text-charcoal">Čas</p>
                      <p className="text-charcoal/70">{details.ceremonyTime} - začátek obřadu</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <MapPin className="text-gold" size={20} />
                    <div>
                      <p className="font-semibold text-charcoal">Místo</p>
                      <p className="text-charcoal/70">{details.venue}</p>
                    </div>
                  </div>

                  <div className="mt-6">
                    <div className="flex items-center gap-2 mb-2">
                      <Input 
                        value={details.venueAddress} 
                        readOnly 
                        className="bg-white/50"
                      />
                      <Button 
                        size="sm"
                        variant="outline"
                        onClick={() => copyToClipboard(details.venueAddress)}
                      >
                        <Copy size={16} />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-charcoal mb-3">Přidat do kalendáře</h4>
                  <div className="space-y-3">
                    <Button 
                      onClick={openGoogleCalendar}
                      className="w-full bg-romantic hover:bg-romantic/90 text-white"
                    >
                      <Calendar className="mr-2" size={16} />
                      Google Calendar
                    </Button>

                    <Button 
                      onClick={openAppleCalendar}
                      variant="outline"
                      className="w-full border-romantic text-romantic hover:bg-romantic/10"
                    >
                      <Calendar className="mr-2" size={16} />
                      Apple Calendar
                    </Button>
                  </div>

                  <div className="mt-6">
                    <h4 className="font-semibold text-charcoal mb-3">Navigace</h4>
                    <div className="space-y-2">
                      <Button 
                        className="w-full bg-gold hover:bg-gold/90 text-white"
                        onClick={() => window.open(details.mapyUrl || 'https://mapy.cz', '_blank')}
                      >
                        <MapPin className="mr-2" size={16} />
                        Mapy.cz
                      </Button>

                      <Button 
                        variant="outline"
                        className="w-full border-gold text-gold hover:bg-gold/10"
                        onClick={() => window.open(details.googleMapsUrl || `https://maps.google.com/?q=${encodeURIComponent(details.venueAddress)}`, '_blank')}
                      >
                        <MapPin className="mr-2" size={16} />
                        Google Maps
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Sdílení */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-center"
        >
          <Card className="bg-gradient-to-r from-romantic/10 to-love/10 rounded-3xl shadow-lg border border-romantic/20 max-w-md mx-auto">
            <CardContent className="p-6">
              <h4 className="font-semibold text-charcoal mb-4">Sdílet detaily</h4>
              <Button 
                onClick={shareEvent}
                className="bg-romantic hover:bg-romantic/90 text-white"
              >
                <Share2 className="mr-2" size={16} />
                Sdílet s přáteli
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}