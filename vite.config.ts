import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import { defineConfig, Plugin } from 'vite';

function protectPersistentDataOnBuildPlugin(): Plugin {
  return {
    name: 'protect-persistent-data-on-build',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      if (!fs.existsSync(distDir)) return;

      // Remove template/live data files from dist/ so uploading dist/ to cPanel NEVER overwrites live user data
      const forbiddenInDist = [
        'erp_data_snapshot.json',
        'erp_local_backup.json',
        'database.sql',
        'fresh_database.sql',
        'admin_deleted_records.sql',
        'admin_deleted_archive.json',
        'db_config.php',
        '.cpanel.yml',
        'erp_storage',
      ];
      for (const rel of forbiddenInDist) {
        const target = path.join(distDir, rel);
        try {
          if (fs.existsSync(target)) {
            fs.rmSync(target, { recursive: true, force: true });
          }
        } catch {}
      }

      // Include db_config.example.php safely in dist/
      const exampleCfg = path.resolve(process.cwd(), 'db_config.example.php');
      if (fs.existsSync(exampleCfg)) {
        try {
          fs.copyFileSync(exampleCfg, path.join(distDir, 'db_config.example.php'));
        } catch {}
      }
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss(), protectPersistentDataOnBuildPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      chunkSizeWarningLimit: 2500,
      rollupOptions: {
        output: {
          manualChunks: undefined,
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
