
import { Utensils } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";

interface MenuItem {
  id: string;
  category: string;
  name: string;
  description?: string;
  isVegetarian: boolean;
  isAvailable: boolean;
  orderIndex: number;
}

const categoryLabels = {
  appetizer: "Předkrmy",
  main: "Hlavní chody", 
  dessert: "Dezerty",
  drinks: "Nápoje"
};

export default function MenuSection() {
  // Fetch menu items from database
  const { data: menuItems = [], isLoading } = useQuery<MenuItem[]>({
    queryKey: ["/api/menu-items"],
    queryFn: () => apiRequest("/api/menu-items"),
  });

  // Group items by category
  const groupedItems = menuItems
    .filter(item => item.isAvailable)
    .reduce((acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    }, {} as Record<string, MenuItem[]>);

  // Sort items within each category
  Object.keys(groupedItems).forEach(category => {
    groupedItems[category].sort((a, b) => a.orderIndex - b.orderIndex);
  });
  return (
    <section id="menu" className="py-20 bg-gradient-to-br from-blush via-cream to-sage">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="font-display text-4xl md:text-5xl font-bold text-charcoal mb-4">
            Občerstvení <span className="heart-decoration">🍽️</span>
          </h2>
          <p className="text-lg text-charcoal/70 max-w-3xl mx-auto mb-8">
            Lahodné pokrmy a nápoje pro náš slavnostní den
          </p>
        </motion.div>

        {/* Občerstvení */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-16"
        >
          <Card className="bg-white/20 backdrop-blur-md rounded-3xl shadow-xl border border-white/20">
            <CardContent className="p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-sage/20 rounded-full">
                  <Utensils className="text-sage" size={24} />
                </div>
                <h3 className="font-display text-2xl font-bold text-charcoal">Svatební menu</h3>
              </div>

              {isLoading ? (
                <div className="text-center py-8">
                  <div className="text-charcoal/70">Načítání menu...</div>
                </div>
              ) : Object.keys(groupedItems).length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-charcoal/70">Menu bude brzy k dispozici...</div>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-8">
                  {Object.entries(groupedItems).map(([category, items]) => (
                    <div key={category}>
                      <h4 className="font-semibold text-charcoal mb-4">
                        {categoryLabels[category as keyof typeof categoryLabels] || category}
                      </h4>
                      <div className="space-y-3">
                        {items.map((item) => (
                          <div key={item.id} className="p-3 bg-white/30 rounded-lg">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="font-medium text-charcoal">{item.name}</p>
                              {item.isVegetarian && (
                                <Badge variant="secondary" className="text-xs">🌱</Badge>
                              )}
                            </div>
                            {item.description && (
                              <p className="text-charcoal/70 text-sm">{item.description}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}
