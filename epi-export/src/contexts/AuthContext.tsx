import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User } from '@supabase/supabase-js';

interface UserProfile {
  id: string;
  user_id: string;
  nome: string;
  email: string;
  ativo: boolean;
  role: string;
}

interface AuthContextType {
  usuario: UserProfile | null;
  user: User | null;
  login: (email: string, senha: string) => Promise<boolean>;
  logout: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isTI: boolean;
  hasAdminAccess: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [usuario, setUsuario] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data: profile } = await (supabase as any)
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .single();

    const { data: roles } = await (supabase as any)
      .from('user_roles')
      .select('role')
      .eq('user_id', userId);

    if (profile) {
      const role = roles?.[0]?.role || 'operador';
      setUsuario({ ...profile, role } as UserProfile);
    }
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user) {
          setUser(session.user);
          setTimeout(() => fetchProfile(session.user.id), 0);
        } else {
          setUser(null);
          setUsuario(null);
        }
        setLoading(false);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  const login = useCallback(async (email: string, senha: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: senha,
    });
    return !error;
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setUsuario(null);
  }, []);

  const isAdmin = usuario?.role === 'admin';
  const isTI = usuario?.role === 'ti';
  const hasAdminAccess = isAdmin || isTI;

  return (
    <AuthContext.Provider value={{
      usuario,
      user,
      login,
      logout,
      isAuthenticated: !!user,
      isAdmin,
      isTI,
      hasAdminAccess,
      loading,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
