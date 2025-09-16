// Local log function to avoid importing from vite.ts
function log(message: string, source = "secrets") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

interface RequiredSecret {
  key: string;
  description: string;
  required: boolean;
  example?: string;
  generateDefault?: () => string;
}

const REQUIRED_SECRETS: RequiredSecret[] = [
  {
    key: 'GEMINI_API_KEY',
    description: 'Google Gemini AI API klíč pro automatické ověřování fotografií',
    required: true,
    example: 'AIza...'
  },
  {
    key: 'ADMIN_EMAIL',
    description: 'E-mail pro admin účet',
    required: false,
    example: 'admin@example.com',
    generateDefault: () => process.env.REPL_OWNER ? `${process.env.REPL_OWNER}@admin.local` : 'admin@example.com'
  },
  {
    key: 'ADMIN_PASSWORD',
    description: 'Heslo pro admin účet',
    required: false,
    generateDefault: () => generateRandomPassword()
  },
  {
    key: 'JWT_SECRET',
    description: 'Kryptograficky bezpečný tajný klíč pro JWT tokeny (min. 32 znaků)',
    required: true,
    example: 'abc123...(náhodný 64+ znakový řetězec)',
    generateDefault: () => generateRandomString(64)
  }
];

function generateRandomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function generateRandomPassword(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < 16; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

export async function initializeSecrets(): Promise<boolean> {
  console.log("🔐 Kontroluji SECRETS a komponenty...");

  // Při remixování může trvat chvíli, než jsou SECRETS dostupné
  // Počkáme trochu a zkusíme znovu načíst environment
  const isRemixedEnvironment = !process.env.GEMINI_API_KEY && process.env.REPL_ID;
  
  if (isRemixedEnvironment) {
    console.log("🔄 Detekován remixovaný projekt, čekám na načtení SECRETS...");
    // Krátká pauza pro načtení SECRETS
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  const missingRequired: RequiredSecret[] = [];
  const missingOptional: RequiredSecret[] = [];
  const missingRequiredAutoGenerable: RequiredSecret[] = [];

  for (const secret of REQUIRED_SECRETS) {
    if (!process.env[secret.key]) {
      if (secret.required) {
        if (secret.generateDefault) {
          missingRequiredAutoGenerable.push(secret);
        } else {
          missingRequired.push(secret);
        }
      } else {
        missingOptional.push(secret);
      }
    }
  }

  // Check critical environment variables
  const criticalEnvVars = ['DATABASE_URL', 'NODE_ENV'];
  const missingCritical = criticalEnvVars.filter(key => !process.env[key]);

  if (missingCritical.length > 0) {
    console.log(`⚠️  Chybějící kritické proměnné: ${missingCritical.join(', ')}`);
    // Set defaults for missing critical vars
    if (!process.env.NODE_ENV) {
      process.env.NODE_ENV = 'development';
      console.log("✅ NODE_ENV nastaveno na 'development'");
    }
  }

  // Auto-generate missing required secrets that have generateDefault functions
  if (missingRequiredAutoGenerable.length > 0) {
    console.log("\n🔧 Generuji chybějící povinné SECRETS...");

    for (const secret of missingRequiredAutoGenerable) {
      if (secret.generateDefault) {
        const defaultValue = secret.generateDefault();
        process.env[secret.key] = defaultValue;

        console.log(`✅ ${secret.key}: vygenerováno`);

        // Special handling for certain secrets
        if (secret.key === 'JWT_SECRET') {
          console.log(`🔐 JWT_SECRET automaticky vygenerován (${defaultValue.length} znaků)`);
        }
      }
    }
  }

  // Pokud chybí povinné SECRETS
  if (missingRequired.length > 0) {
    const isRemixed = process.env.REPL_ID && !process.env.REPL_OWNER;
    
    if (isRemixed) {
      console.log("\n🎉 VÍTEJTE V REMIXOVANÉ SVATEBNÍ APLIKACI!");
      console.log("=" .repeat(50));
      console.log("Pro spuštění potřebujete nastavit tyto SECRETS:");
    } else {
      console.log("\n🚨 CHYBÍ POVINNÉ SECRETS:");
      console.log("=" .repeat(50));
    }

    for (const secret of missingRequired) {
      console.log(`❌ ${secret.key}`);
      console.log(`   📝 ${secret.description}`);
      if (secret.example) {
        console.log(`   💡 Příklad: ${secret.example}`);
      }
      console.log("");
    }

    console.log("🔧 NÁVOD K NASTAVENÍ:");
    console.log("1. Otevřete záložku 'Secrets' (🔒) v levém panelu");
    console.log("2. Klikněte 'New Secret'");
    console.log("3. Přidejte chybějící SECRETS podle výše uvedených názvů");
    console.log("4. Restartujte aplikaci (Stop → Run)");
    
    if (isRemixed) {
      console.log("\n💡 TIPY PRO REMIXOVÁNÍ:");
      console.log("- Nejdůležitější je GEMINI_API_KEY pro AI ověřování fotek");
      console.log("- Ostatní SECRETS se vygenerují automaticky");
      console.log("- Po nastavení se vytvoří všechny 37 fotografických výzev");
    }
    
    console.log("\n⚠️  Aplikace se nepustí bez povinných SECRETS!");

    return false;
  }

  // Auto-generate missing optional secrets that have generateDefault functions
  if (missingOptional.length > 0) {
    console.log("\n🔧 Generuji chybějící volitelné SECRETS...");

    for (const secret of missingOptional) {
      if (secret.generateDefault) {
        const defaultValue = secret.generateDefault();
        process.env[secret.key] = defaultValue;

        console.log(`✅ ${secret.key}: vygenerováno`);

        // Special handling for certain secrets
        if (secret.key === 'ADMIN_PASSWORD') {
          console.log(`🔑 Vygenerované admin heslo: ${defaultValue}`);
          console.log("💾 Doporučujeme si heslo uložit nebo změnit v Secrets");
        }
      }
    }
  }

  // Ověř JWT konfiguraci po nastavení všech SECRETS
  try {
    const { verifyJwtConfiguration } = await import('./utils/jwt');
    const jwtValidation = verifyJwtConfiguration();
    
    if (!jwtValidation.isValid) {
      console.error("🚨 JWT konfigurace je neplatná:", jwtValidation.error);
      console.log("💡 Zkontrolujte, že JWT_SECRET má alespoň 32 znaků a je kryptograficky bezpečný");
      return false;
    }
    
    console.log("🔐 JWT konfigurace je bezpečná a funkční");
  } catch (error) {
    console.error("⚠️ Nelze ověřit JWT konfiguraci:", error);
  }

  console.log("✅ Všechny potřebné SECRETS jsou nastaveny");
  return true;
}

export function getSecretStatus(): { required: string[], optional: string[], missing: string[] } {
  const required: string[] = [];
  const optional: string[] = [];
  const missing: string[] = [];

  for (const secret of REQUIRED_SECRETS) {
    if (process.env[secret.key]) {
      if (secret.required) {
        required.push(secret.key);
      } else {
        optional.push(secret.key);
      }
    } else {
      missing.push(secret.key);
    }
  }

  return { required, optional, missing };
}