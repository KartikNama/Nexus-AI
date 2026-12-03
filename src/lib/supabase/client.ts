// Supabase browser client commented out for static GitHub Pages mode (no DB/env required)
// import { createBrowserClient } from "@supabase/ssr";

interface StubChannel {
  on: (..._args: unknown[]) => StubChannel;
  subscribe: () => StubChannel;
}

export function createClient() {
  /*
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
  */
  const stubChannel: StubChannel = {
    on: () => stubChannel,
    subscribe: () => stubChannel,
  };

  return {
    auth: {
      getUser: async () => ({ data: { user: null as { id: string; email?: string; user_metadata?: Record<string, unknown> } | null }, error: null }),
      getSession: async () => ({ data: { session: null as { user?: { id: string } } | null }, error: null }),
      signOut: async () => ({ error: null }),
      setSession: async (_params?: unknown) => ({ error: null as Error | null }),
      updateUser: async (_params?: unknown) => ({ error: null as Error | null }),
      signInWithOAuth: async (_params?: unknown) => ({ error: null as Error | null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    channel: (_topic?: string) => stubChannel,
    removeChannel: async (_ch?: unknown) => {},
    from: (_table?: string) => ({
      select: () => ({ data: [], error: null }),
      insert: () => ({ data: null, error: null }),
      update: () => ({ data: null, error: null }),
      delete: () => ({ data: null, error: null }),
    }),
  };
}
