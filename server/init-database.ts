import { db } from "./db";
import { initMiniGames } from "./init-mini-games";
import { initChallenges } from "./init-challenges";
import { initAchievements } from "./init-achievements";

export async function initializeDatabase() {
  try {
    console.log("🔄 Initializing database...");

    // Initialize mini-games
    console.log("🎮 Initializing mini-games...");
    await initMiniGames();

    // Initialize challenges
    console.log("🎯 Initializing challenges...");
    await initChallenges();

    // Initialize achievements
    console.log("🏆 Initializing achievements...");
    await initAchievements();

    console.log("✅ Database initialization completed successfully");

    return true;
  } catch (error) {
    console.error("❌ Database initialization failed:", error);
    return false;
  }
}

// Auto-run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  initializeDatabase()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}