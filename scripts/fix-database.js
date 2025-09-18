
#!/usr/bin/env node

const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

async function fixDatabase() {
  console.log('🔧 Opravuji databázové připojení...');
  
  try {
    // Zkus spustit migrate
    console.log('📊 Spouštím databázové migrace...');
    await execAsync('npx drizzle-kit push:pg');
    console.log('✅ Migrace dokončeny');
    
    // Zkus spustit SQL migrace
    if (process.env.DATABASE_URL) {
      console.log('🗃️ Aplikuji SQL migrace...');
      await execAsync('cat migrations/0004_fix_content_management_tables.sql | psql $DATABASE_URL');
      console.log('✅ SQL migrace aplikovány');
    }
    
    console.log('🎉 Databáze byla úspěšně opravena!');
    console.log('🔄 Restartuj server pomocí Ctrl+C a znovu spusť aplikaci');
    
  } catch (error) {
    console.error('❌ Chyba při opravě databáze:', error.message);
    console.log('💡 Zkus ručně v Database panelu vytvořit novou databázi');
  }
}

fixDatabase();
