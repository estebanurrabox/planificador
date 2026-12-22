import { createClient } from '@/lib/supabase/server'

export async function requireProfe() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { supabase, user: null, error: 'No autenticado.' as const }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single() as { data: { role: string } | null }

  if (profile?.role !== 'profe') {
    return { supabase, user: null, error: 'Sin permisos.' as const }
  }

  return { supabase, user, error: null }
}
