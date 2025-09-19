import { storage } from "./storage";

interface UserLevel {
  id: string;
  userId: string;
  level: number;
  experience: number;
  title: string;
}

interface LevelRequirement {
  level: number;
  experienceRequired: number;
  title: string;
  badge: string;
  perks: string[];
}

const LEVEL_REQUIREMENTS: LevelRequirement[] = [
  { level: 1, experienceRequired: 0, title: "Svatební nováček", badge: "🌟", perks: [] },
  { level: 2, experienceRequired: 100, title: "Začínající fotograf", badge: "📸", perks: ["Extra 5 bodů za fotky"] },
  { level: 3, experienceRequired: 250, title: "Aktivní host", badge: "🎉", perks: ["Odemknutí speciálních výzev"] },
  { level: 4, experienceRequired: 500, title: "Foto nadšenec", badge: "📷", perks: ["2x body za večerní fotky"] },
  { level: 5, experienceRequired: 1000, title: "Svatební expert", badge: "🏆", perks: ["Přístup k exkluzivním mini-hrám"] },
  { level: 6, experienceRequired: 1500, title: "Mistr objektivu", badge: "🎭", perks: ["3x body za skupinové fotky"] },
  { level: 7, experienceRequired: 2500, title: "Legendární fotograf", badge: "👑", perks: ["Vlastní výzvy", "VIP status"] },
  { level: 8, experienceRequired: 4000, title: "Svatební virtuos", badge: "💎", perks: ["Nekonečné uploady", "Mentor status"] },
  { level: 9, experienceRequired: 6000, title: "Nesmrtelná legenda", badge: "🌟", perks: ["Všechny perks", "Hall of Fame"] },
  { level: 10, experienceRequired: 10000, title: "Svatební bůh", badge: "⚡", perks: ["Ultimátní status"] }
];

export class LevelSystem {

  async addExperience(userEmail: string, points: number, reason: string): Promise<void> {
    try {
      // Get user ID from email for database operations
      const user = await storage.getAuthUserByEmail(userEmail);
      if (!user) {
        console.error(`User not found for email: ${userEmail}`);
        return;
      }

      const currentLevel = await this.getUserLevel(user.id);
      const newExperience = currentLevel.experience + points;
      const newLevelData = this.getCurrentLevelFromExperience(newExperience);
      const newLevel = newLevelData.level;

      // Check if user leveled up
      const leveledUp = newLevel > currentLevel.level;

      // Update user level with complete data (using user ID)
      await storage.saveUserLevel({
        ...currentLevel,
        userId: user.id, // Ensure we use the correct user ID
        experience: newExperience,
        level: newLevel,
        title: newLevelData.title,
        lastUpdated: new Date()
      });

      // Log the experience gain (using email for behavior logs)
      await storage.logUserBehavior({
        userEmail: userEmail,
        actionType: 'experience_gained',
        details: `Získal ${points} XP za ${reason}`,
        pointsEarned: points
      });

      // Log level up if it happened
      if (leveledUp) {
        await storage.logUserBehavior({
          userEmail: userEmail,
          actionType: 'level_up',
          details: `Postoupil na level ${newLevel}!`,
          pointsEarned: 0
        });
        console.log(`🎉 ${userEmail} leveled up to level ${newLevel}!`);
      }

      console.log(`📈 ${userEmail} gained ${points} XP for ${reason}. New total: ${newExperience} XP (Level ${newLevel})`);
    } catch (error) {
      console.error('Error adding experience:', error);
    }
  }

  async getUserLevel(userId: string): Promise<UserLevel> {
    try {
      let userLevel = await storage.getUserLevel(userId);

      if (!userLevel) {
        // Create initial level for new user
        userLevel = {
          id: `level_${userId}_${Date.now()}`, // Generate unique ID
          userId,
          level: 1,
          experience: 0,
          title: "Svatební nováček"
        };
        await storage.saveUserLevel(userLevel);
      }

      return userLevel;
    } catch (error) {
      console.error('Error getting user level:', error);
      return { id: `level_${userId}_${Date.now()}`, userId, level: 1, experience: 0, title: "Svatební nováček" };
    }
  }

  async getUserLevelByEmail(userEmail: string): Promise<UserLevel> {
    try {
      // Get user ID from email
      const user = await storage.getAuthUserByEmail(userEmail);
      if (!user) {
        throw new Error(`User not found for email: ${userEmail}`);
      }
      
      return await this.getUserLevel(user.id);
    } catch (error) {
      console.error('Error getting user level by email:', error);
      // Fallback: create minimal level data
      return { 
        id: `level_unknown_${Date.now()}`, 
        userId: 'unknown', 
        level: 1, 
        experience: 0, 
        title: "Svatební nováček" 
      };
    }
  }

  // Fix method to correctly determine current level from experience
  getCurrentLevelFromExperience(experience: number): { level: number; title: string; badge: string } {
    for (let i = LEVEL_REQUIREMENTS.length - 1; i >= 0; i--) {
      if (experience >= LEVEL_REQUIREMENTS[i].experienceRequired) {
        return {
          level: LEVEL_REQUIREMENTS[i].level,
          title: LEVEL_REQUIREMENTS[i].title,
          badge: LEVEL_REQUIREMENTS[i].badge
        };
      }
    }
    return { level: 1, title: "Svatební nováček", badge: "🌟" };
  }

  private calculateLevel(experience: number): { level: number; title: string; badge: string } {
    for (let i = LEVEL_REQUIREMENTS.length - 1; i >= 0; i--) {
      if (experience >= LEVEL_REQUIREMENTS[i].experienceRequired) {
        return {
          level: LEVEL_REQUIREMENTS[i].level,
          title: LEVEL_REQUIREMENTS[i].title,
          badge: LEVEL_REQUIREMENTS[i].badge
        };
      }
    }
    return { level: 1, title: "Svatební nováček", badge: "🌟" };
  }

  private calculateLevelNumber(experience: number): number {
    for (let i = LEVEL_REQUIREMENTS.length - 1; i >= 0; i--) {
      if (experience >= LEVEL_REQUIREMENTS[i].experienceRequired) {
        return LEVEL_REQUIREMENTS[i].level;
      }
    }
    return 1;
  }

  getLevelRequirements(): LevelRequirement[] {
    return LEVEL_REQUIREMENTS;
  }

  getExperienceForNextLevel(currentExperience: number): number {
    const currentLevel = this.calculateLevel(currentExperience);
    const nextLevelReq = LEVEL_REQUIREMENTS.find(req => req.level > currentLevel.level);

    if (!nextLevelReq) {
      return 0; // Max level reached
    }

    // Return XP needed to reach next level
    return nextLevelReq.experienceRequired - currentExperience;
  }

  async getLevelLeaderboard(): Promise<UserLevel[]> {
    try {
      return await storage.getLevelLeaderboard();
    } catch (error) {
      console.error('Error getting level leaderboard:', error);
      return [];
    }
  }
}

export const levelSystem = new LevelSystem();