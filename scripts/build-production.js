import esbuild from 'esbuild';
import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

console.log('🏗️  Starting production build...');

try {
  // First, build the client with Vite
  console.log('📦 Building client application...');
  execSync('vite build', { stdio: 'inherit' });

  // Copy shared folder to dist for shared imports
  console.log('📂 Copying shared folder...');
  execSync('cp -r shared dist/', { stdio: 'inherit' });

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
      'vite/dist/node/index.js',
      '../vite.config',
      '../vite.config.ts',
      './vite',
      './vite.ts',
      // Additional Vite related externals to prevent bundling issues
      'vite/dist/node',
      '@vite/client'
    ],
    // Conditionally exclude development-only modules
    plugins: [
      {
        name: 'development-externals',
        setup(build) {
          // Mark vite imports as external to prevent bundling
          build.onResolve({ filter: /^vite$/ }, (args) => {
            console.log(`📤 Externalizing vite package: ${args.path}`);
            return { path: args.path, external: true };
          });
          
          // Handle any vite-related imports more broadly
          build.onResolve({ filter: /^vite\// }, (args) => {
            console.log(`📤 Externalizing vite subpath: ${args.path}`);
            return { path: args.path, external: true };
          });
          
          build.onResolve({ filter: /vite\.ts$/ }, (args) => {
            console.log(`📤 Externalizing vite.ts file: ${args.path}`);
            return { path: args.path, external: true };
          });
          
          build.onResolve({ filter: /vite\.config/ }, (args) => {
            console.log(`📤 Externalizing vite.config: ${args.path}`);
            return { path: args.path, external: true };
          });
          
          // Handle the specific import path from server/index.ts
          build.onResolve({ filter: /\.\/vite$/ }, (args) => {
            console.log(`📤 Externalizing ./vite import: ${args.path}`);
            return { path: args.path, external: true };
          });

          // Handle @shared path alias  
          build.onResolve({ filter: /^@shared/ }, (args) => {
            let relativePath = args.path.replace('@shared', '../shared');
            // Add .ts extension if not present
            if (!relativePath.endsWith('.ts') && !relativePath.endsWith('.js')) {
              relativePath += '.ts';
            }
            const absolutePath = path.resolve(args.resolveDir, relativePath);
            return { path: absolutePath };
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