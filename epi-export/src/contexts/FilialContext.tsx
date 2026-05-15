import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './AuthContext';

export type Filial = 'montes_claros' | 'brasilia_minas';

export const FILIAL_LABELS: Record<Filial, string> = {
  montes_claros: 'Montes Claros - Matriz',
  brasilia_minas: 'Brasília de Minas - Filial',
};

interface FilialContextType {
  filial: Filial;
  setFilial: (f: Filial) => void;
  filiaisDisponiveis: Filial[];
  loading: boolean;
}

const FilialContext = createContext<FilialContextType>({} as FilialContextType);

export function FilialProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [filial, setFilial] = useState<Filial>('montes_claros');
  const [filiaisDisponiveis, setFiliaisDisponiveis] = useState<Filial[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFilial = async () => {
      if (!user) { setLoading(false); return; }
      const [{ data: profileData }, { data: roles }] = await Promise.all([
        (supabase as any).from('epi_profiles').select('filial').eq('user_id', user.id),
        (supabase as any).from('epi_user_roles').select('role').eq('user_id', user.id),
      ]);

      const userRoles = (roles || []).map((r: any) => r.role);
      const isAdminOrOperador = userRoles.includes('admin') || userRoles.includes('operador');

      if (isAdminOrOperador) {
        // Admins and operadores (Segurança) access both cities
        setFiliaisDisponiveis(['montes_claros', 'brasilia_minas']);
      } else if (profileData && profileData.length > 0) {
        const userFilial = profileData[0].filial as Filial;
        setFilial(userFilial);
        setFiliaisDisponiveis([userFilial]);
      }

      setLoading(false);
    };
    fetchFilial();
  }, [user]);

  return (
    <FilialContext.Provider value={{ filial, setFilial, filiaisDisponiveis, loading }}>
      {children}
    </FilialContext.Provider>
  );
}

export const useFilial = () => useContext(FilialContext);
