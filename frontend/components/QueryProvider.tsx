'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useAurelStore } from '@/lib/store';

interface AuthContextValue {
  user: User | null;
  userId: string | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  userId: null,
  isLoading: true,
  signOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const prevUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const syncUser = (nextUser: User | null) => {
      const nextId = nextUser?.id ?? null;
      const prevId = prevUserIdRef.current;

      // Hard cache isolation: purge all TanStack Query caches & reset Zustand UI state
      // whenever a member signs out or switches accounts.
      if (prevId !== null && prevId !== nextId) {
        queryClient.clear();
        useAurelStore.getState().resetUI();
      } else if (nextId === null && prevId !== null) {
        queryClient.clear();
        useAurelStore.getState().resetUI();
      }

      prevUserIdRef.current = nextId;
      if (active) {
        setUser(nextUser);
        setIsLoading(false);
      }
    };

    supabase.auth.getUser().then((res: { data: { user: User | null } }) => {
      syncUser(res.data.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event: AuthChangeEvent, session: Session | null) => {
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
        useAurelStore.getState().resetUI();
        prevUserIdRef.current = null;
        if (active) {
          setUser(null);
          setIsLoading(false);
        }
        return;
      }
      syncUser(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  const signOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    queryClient.clear();
    useAurelStore.getState().resetUI();
    prevUserIdRef.current = null;
    setUser(null);
    router.push('/login');
    router.refresh();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userId: user?.id ?? null,
        isLoading,
        signOut,
      }}
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </AuthContext.Provider>
  );
}
