import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // VITE_* is our own naming; NEXT_PUBLIC_* is what the Vercel <-> Supabase integration creates.
  // Only these public prefixes reach the browser. Secret keys (SUPABASE_SERVICE_ROLE_KEY etc.) never do.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
})
