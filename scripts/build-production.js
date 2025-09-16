import esbuild from 'esbuild';
import { execSync } from 'child_process';

console.log('🏗️  Starting production build...');

try {
  // First, build the client with Vite
  console.log('📦 Building client application...');
  execSync('vite build', { stdio: 'inherit' });

  // Then, build the server with esbuild, excluding Vite dependencies
  console.log('🖥️  Building server application...');
  await esbuild.build({
    entryPoints: ['server/index.ts'],
    platform: 'node',
    packages: 'external',
    bundle: true,
    format: 'esm',
    outdir: 'dist',
    external: [
      'vite',
      '../vite.config',
      '../vite.config.ts',
      './vite',
      './vite.ts'
    ],
    // Conditionally exclude development-only modules
    plugins: [
      {
        name: 'development-externals',
        setup(build) {
          // Mark vite imports as external to prevent bundling
          build.onResolve({ filter: /vite\.ts$/ }, (args) => {
            console.log(`📤 Externalizing: ${args.path}`);
            return { path: args.path, external: true };
          });
          
          build.onResolve({ filter: /vite\.config/ }, (args) => {
            console.log(`📤 Externalizing: ${args.path}`);
            return { path: args.path, external: true };
          });
        }
      }
    ]
  });

  console.log('✅ Production build completed successfully!');
  console.log('📁 Built files:');
  console.log('   - Client: dist/ (static files)');
  console.log('   - Server: dist/index.js');
  
} catch (error) {
  console.error('❌ Build failed:', error.message);
  process.exit(1);
}