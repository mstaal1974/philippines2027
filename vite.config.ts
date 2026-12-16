import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Accept the Supabase variables under any of the names they're commonly given:
// our own VITE_* names, or the ones Vercel's Supabase integration creates
// (NEXT_PUBLIC_SUPABASE_*, SUPABASE_*). Only the URL and the public anon /
// publishable key are passed to the browser — never the service role key.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const pick = (...names: string[]) => names.map(n => env[n]).find(Boolean) ?? ''

  const url = pick('VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL')
  const key = pick(
    'VITE_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_ANON_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
  )

  return {
    plugins: [react()],
    define: {
      __SUPABASE_URL__: JSON.stringify(url),
      __SUPABASE_ANON_KEY__: JSON.stringify(key),
    },
  }
})
