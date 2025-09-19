
import { storage } from "./storage";
import { achievementSystem } from "./achievement-system";
import { achievements } from "../shared/schema";

export async function initAchievements() {
  try {
    console.log("🏆 Initializing achievements...");
    
    // Get all achievement definitions
    const achievements = achievementSystem.getAllAchievements();
    
    // Check if achievements already exist in database
    const existingAchievements = await storage.getAllAchievements();
    
    if (existingAchievements.length === 0) {
      console.log("📥 No achievements found in database. Creating achievements...");
      
      // Insert all achievements into database
      for (const achievement of achievements) {
        await storage.saveAchievement({
          id: achievement.id,
          title: achievement.title,
          description: achievement.description,
          icon: achievement.icon,
          type: achievement.type,
          requirementAction: achievement.requirement.action,
          requirementCount: achievement.requirement.count,
          requirementTimeframe: achievement.requirement.timeframe || null,
          points: achievement.points,
          rarity: achievement.rarity
        });
        
        console.log(`✅ Created achievement: ${achievement.title}`);
      }
      
      console.log(`🎉 Successfully created ${achievements.length} achievements!`);
    } else {
      console.log(`✅ Found ${existingAchievements.length} existing achievements in database`);
      
      // Check if we need to add any new achievements
      const existingIds = existingAchievements.map(a => a.id);
      const newAchievements = achievements.filter(a => !existingIds.includes(a.id));
      
      if (newAchievements.length > 0) {
        console.log(`📥 Adding ${newAchievements.length} new achievements...`);
        
        for (const achievement of newAchievements) {
          await storage.saveAchievement({
            id: achievement.id,
            title: achievement.title,
            description: achievement.description,
            icon: achievement.icon,
            type: achievement.type,
            requirementAction: achievement.requirement.action,
            requirementCount: achievement.requirement.count,
            requirementTimeframe: achievement.requirement.timeframe || null,
            points: achievement.points,
            rarity: achievement.rarity
          });
          
          console.log(`✅ Added new achievement: ${achievement.title}`);
        }
      }
    }
    
    return true;
  } catch (error) {
    console.error("❌ Failed to initialize achievements:", error);
    return false;
  }
}
