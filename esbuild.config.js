import esbuild from 'esbuild';

await esbuild.build({
  entryPoints: ['server/index.ts'],
  platform: 'node',
  packages: 'external',
  bundle: true,
  format: 'esm',
  outdir: 'dist',
  external: [
    'vite',
    '../vite.config'
  ],
  // Conditionally exclude development-only modules
  plugins: [
    {
      name: 'conditional-externals',
      setup(build) {
        // Mark vite imports as external to prevent bundling development dependencies
        build.onResolve({ filter: /^\.\/vite$/ }, (args) => {
          return { path: args.path, external: true };
        });
        
        build.onResolve({ filter: /^\.\/serve-static$/ }, (args) => {
          return { path: args.path, external: false };
        });
      }
    }
  ]
});