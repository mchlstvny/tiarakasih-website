import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    host: '127.0.0.1',
    fs: {
      deny: [
        '.env', '.env.*', '*.local', '.npmrc', '*.{crt,pem,key,pfx,p12}', '**/.git/**',
        '**/data/**', '**/private/**', '**/confidential/**', '**/uploads/**',
        '**/backups/**', '**/supabase/**', '**/scripts/**', '**/*.{xlsx,xls,xlsm,csv,tsv,ods,pdf,sql}',
      ],
    },
  },
})
