import { Outlet, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { LogOut, HardHat, LayoutDashboard, Package, BoxIcon, ClipboardList, AlertTriangle, FileText, Users, Menu, X, MapPin, FileSignature, Settings, Ruler, Flame, Droplets } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { FilialProvider, useFilial, FILIAL_LABELS } from '@/contexts/FilialContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import logoCervantes from '@/assets/logo-cervantes.png';

const menuItems = [
  { title: 'Dashboard', url: '/epi/dashboard', icon: LayoutDashboard },
  { title: 'Entregas', url: '/epi/entregas', icon: ClipboardList },
  { title: 'Vencimentos', url: '/epi/vencimentos', icon: AlertTriangle },
  { title: 'Extintores', url: '/epi/extintores', icon: Flame },
  { title: 'Hidrantes', url: '/epi/hidrantes', icon: Droplets },
  { title: 'Estoque de EPI', url: '/epi/estoque', icon: BoxIcon },
  { title: 'Assinaturas', url: '/epi/assinaturas', icon: FileSignature },
  { title: 'Relatórios', url: '/epi/relatorios', icon: FileText },
];

// Item visível apenas para operadores e admins (setor de segurança)
const operadorItems = [
  { title: 'Estoque por Tamanho', url: '/epi/estoque-tamanhos', icon: Ruler },
];

const adminItems = [
  { title: 'Cadastro de EPIs', url: '/epi/cadastro', icon: Package },
  { title: 'Configurações', url: '/epi/admin/configuracoes', icon: Settings },
  { title: 'Usuários', url: '/epi/admin/usuarios', icon: Users },
];

function FilialSelector() {
  const { filial, setFilial, filiaisDisponiveis } = useFilial();
  if (filiaisDisponiveis.length <= 1) {
    return (
      <div className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted-foreground">
        <MapPin className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{FILIAL_LABELS[filial]}</span>
      </div>
    );
  }
  return (
    <Select value={filial} onValueChange={(v) => setFilial(v as any)}>
      <SelectTrigger className="h-8 w-[200px] text-xs gap-1">
        <MapPin className="h-3.5 w-3.5 shrink-0" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {filiaisDisponiveis.map(f => (
          <SelectItem key={f} value={f}>{FILIAL_LABELS[f]}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function EpiLayoutInner() {
  const { isAuthenticated, loading, logout, usuario, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isEpiAdmin, setIsEpiAdmin] = useState(false);
  const [isEpiOperador, setIsEpiOperador] = useState(false);

  useEffect(() => {
    const checkEpiRole = async () => {
      if (!user) return;
      const { data } = await (supabase as any)
        .from('epi_user_roles')
        .select('role')
        .eq('user_id', user.id);
      const roles = (data || []).map((r: any) => r.role);
      setIsEpiAdmin(roles.includes('admin'));
      setIsEpiOperador(roles.includes('operador'));
    };
    checkEpiRole();
  }, [user]);

  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/epi/login" replace />;

  const handleLogout = () => { logout(); navigate('/hub'); };

  const NavLink = ({ item }: { item: typeof menuItems[0] }) => {
    const active = location.pathname === item.url;
    return (
      <button
        onClick={() => { navigate(item.url); setSidebarOpen(false); }}
        className={cn(
          'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors w-full text-left',
          active
            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        )}
      >
        <item.icon className="h-4 w-4 shrink-0" />
        {item.title}
      </button>
    );
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center">
            <HardHat className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold text-sm">Controle de EPI's</span>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">Menu</p>
        {menuItems.map(item => <NavLink key={item.url} item={item} />)}
        {(isEpiOperador || isEpiAdmin) && operadorItems.map(item => <NavLink key={item.url} item={item} />)}
        {isEpiAdmin && (
          <div className="pt-3">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">Administração</p>
            {adminItems.map(item => <NavLink key={item.url} item={item} />)}
          </div>
        )}
      </nav>
      <div className="p-3 border-t space-y-2">
        <div className="px-3">
          <p className="text-sm font-medium truncate">{usuario?.nome || 'Usuário'}</p>
          <p className="text-xs text-muted-foreground">EPI</p>
        </div>
        <div className="px-3 pt-2 border-t">
          <img
            src={logoCervantes}
            alt="Cervantes Distribuidora Ambev"
            className="w-full h-auto object-contain dark:invert"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex w-full">
      <aside className="hidden md:flex w-56 border-r bg-background flex-col shrink-0">
        <SidebarContent />
      </aside>
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 bg-background shadow-lg">
            <SidebarContent />
          </aside>
        </div>
      )}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 flex items-center justify-between border-b px-4 bg-background sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="md:hidden h-8 w-8" onClick={() => setSidebarOpen(true)}>
              <Menu className="h-4 w-4" />
            </Button>
            <h1 className="text-lg font-bold text-emerald-600 dark:text-emerald-400 truncate">Controle de EPI's</h1>
          </div>
          <div className="flex items-center gap-1">
            <FilialSelector />
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={handleLogout} className="text-destructive hover:bg-destructive/10 gap-1.5">
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </header>
        <main className="flex-1 overflow-auto">
          <div className="p-4 md:p-6 max-w-screen-2xl mx-auto w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export function EpiLayout() {
  return (
    <FilialProvider>
      <EpiLayoutInner />
    </FilialProvider>
  );
}
