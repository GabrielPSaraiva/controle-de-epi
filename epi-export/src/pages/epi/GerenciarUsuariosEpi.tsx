import { useState, useEffect } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { Users, PlusCircle, UserCheck, UserX, Trash2, HardHat, LogOut, ArrowLeft, Pencil } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { ThemeToggle } from '@/components/ThemeToggle';
import { toast } from 'sonner';

import { FILIAL_LABELS, type Filial } from '@/contexts/FilialContext';

interface EpiUser {
  id: string;
  user_id: string;
  nome: string;
  email: string;
  ativo: boolean;
  role?: string;
  filial?: string;
}

const roleLabel: Record<string, string> = {
  admin: 'Administrador',
  operador: 'Segurança',
};

const roleBadgeColor: Record<string, string> = {
  admin: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  operador: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400',
};

export default function GerenciarUsuariosEpi() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [isEpiAdmin, setIsEpiAdmin] = useState<boolean | null>(null);
  const [usuarios, setUsuarios] = useState<EpiUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [role, setRole] = useState('operador');
  const [filialUsuario, setFilialUsuario] = useState<Filial | 'ambas'>('montes_claros');
  const [erro, setErro] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EpiUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState('');
  const [editTarget, setEditTarget] = useState<EpiUser | null>(null);
  const [editNome, setEditNome] = useState('');
  const [editRole, setEditRole] = useState('operador');
  const [editFilial, setEditFilial] = useState<Filial | 'ambas'>('montes_claros');
  const [editAtivo, setEditAtivo] = useState(true);
  const [editSenha, setEditSenha] = useState('');
  const [editErro, setEditErro] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const usuariosFiltrados = usuarios.filter(u => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.nome.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (roleLabel[u.role || 'operador'] || '').toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    const check = async () => {
      if (!user) return;
      const { data } = await (supabase as any)
        .from('epi_user_roles')
        .select('role')
        .eq('user_id', user.id);
      const roles = (data || []).map((r: any) => r.role);
      setIsEpiAdmin(roles.includes('admin'));
    };
    check();
  }, [user]);

  const fetchUsers = async () => {
    setLoading(true);
    const { data: profiles } = await (supabase as any).from('epi_profiles').select('*');
    const { data: roles } = await (supabase as any).from('epi_user_roles').select('*');
    if (profiles) {
      const merged = profiles.map((p: any) => {
        const userRole = roles?.find((r: any) => r.user_id === p.user_id);
        return { ...p, role: userRole?.role || 'operador' };
      });
      setUsuarios(merged);
    }
    setLoading(false);
  };

  useEffect(() => { fetchUsers(); }, []);

  if (isEpiAdmin === false) {
    return <Navigate to="/epi/dashboard" replace />;
  }

  const resetForm = () => { setNome(''); setEmail(''); setSenha(''); setRole('operador'); setFilialUsuario('montes_claros'); setErro(''); };

  const handleSave = async () => {
    if (!nome.trim() || nome.trim().length > 100) { setErro('Informe um nome válido (até 100 caracteres).'); return; }
    if (!email.trim() || email.trim().length > 255) { setErro('Informe um e-mail válido.'); return; }
    setSaving(true); setErro('');

    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      const response = await supabase.functions.invoke('manage-epi-user', {
        body: { email: email.trim(), password: senha || undefined, nome: nome.trim(), role, filial: filialUsuario },
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (response.error) { setErro(response.error.message || 'Erro ao criar usuário.'); setSaving(false); return; }
      if (response.data?.error) { setErro(response.data.error); setSaving(false); return; }
      toast.success(`Usuário ${nome.trim()} cadastrado no sistema de EPI!`);
      setShowForm(false); resetForm(); fetchUsers();
    } catch (err: any) { setErro(err.message || 'Erro inesperado.'); }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      const response = await supabase.functions.invoke('manage-epi-user', {
        body: { action: 'delete', user_id: deleteTarget.user_id },
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (response.error || response.data?.error) {
        toast.error('Erro ao remover usuário do EPI.');
      } else {
        toast.success(`Usuário ${deleteTarget.nome} removido do sistema de EPI.`);
        fetchUsers();
      }
    } catch {
      toast.error('Erro inesperado ao remover.');
    }
    setDeleting(false);
    setDeleteTarget(null);
  };

  const handleLogout = () => { logout(); navigate('/hub'); };

  const openEdit = (u: EpiUser) => {
    setEditTarget(u);
    setEditNome(u.nome);
    setEditRole(u.role || 'operador');
    setEditFilial((u.filial as Filial) || 'montes_claros');
    setEditAtivo(u.ativo);
    setEditSenha('');
    setEditErro('');
  };

  const handleEditSave = async () => {
    if (!editTarget) return;
    if (!editNome.trim() || editNome.trim().length > 100) { setEditErro('Informe um nome válido (até 100 caracteres).'); return; }
    if (editSenha && editSenha.length < 6) { setEditErro('Senha deve ter no mínimo 6 caracteres.'); return; }
    setEditSaving(true); setEditErro('');
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      const response = await supabase.functions.invoke('manage-epi-user', {
        body: {
          action: 'update',
          user_id: editTarget.user_id,
          nome: editNome.trim(),
          role: editRole,
          filial: editFilial,
          ativo: editAtivo,
          password: editSenha || undefined,
        },
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (response.error) { setEditErro(response.error.message || 'Erro ao salvar.'); setEditSaving(false); return; }
      if (response.data?.error) { setEditErro(response.data.error); setEditSaving(false); return; }
      toast.success(`Usuário ${editNome.trim()} atualizado.`);
      setEditTarget(null);
      fetchUsers();
    } catch (err: any) { setEditErro(err.message || 'Erro inesperado.'); }
    setEditSaving(false);
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <Users className="h-5 w-5 text-primary" />
              <h2 className="text-lg sm:text-xl font-bold">Gerenciar Usuários - EPI</h2>
              <Badge variant="secondary" className="text-xs">{usuarios.length} usuário(s)</Badge>
            </div>
            <Button onClick={() => { resetForm(); setShowForm(true); }} className="gap-2 w-full sm:w-auto">
              <PlusCircle className="h-4 w-4" /> Novo Usuário
            </Button>
          </div>

          <Input
            placeholder="Pesquisar por nome, e-mail ou perfil..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-md"
          />

          {loading ? (
            <p className="text-center text-muted-foreground py-8">Carregando...</p>
          ) : usuariosFiltrados.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhum usuário encontrado.</p>
          ) : isMobile ? (
            <div className="space-y-3">
              {usuariosFiltrados.map(u => (
                <Card key={u.id}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{u.nome}</p>
                        <p className="text-sm text-muted-foreground truncate">{u.email}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <Badge className={`${roleBadgeColor[u.role || 'operador']} text-[11px]`}>{roleLabel[u.role || 'operador']}</Badge>
                        {u.ativo ? (
                          <span className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1"><UserCheck className="h-3 w-3" /> Ativo</span>
                        ) : (
                          <span className="text-xs text-muted-foreground flex items-center gap-1"><UserX className="h-3 w-3" /> Inativo</span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 mt-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(u)}>
                        <Pencil className="h-3.5 w-3.5 mr-1" /> Editar
                      </Button>
                      {u.user_id !== user?.id && (
                        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(u)}>
                          <Trash2 className="h-3.5 w-3.5 mr-1" /> Remover
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>E-mail</TableHead>
                    <TableHead>Perfil</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[80px]">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usuariosFiltrados.map(u => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium whitespace-nowrap">{u.nome}</TableCell>
                      <TableCell className="text-muted-foreground">{u.email}</TableCell>
                      <TableCell><Badge className={roleBadgeColor[u.role || 'operador']}>{roleLabel[u.role || 'operador']}</Badge></TableCell>
                      <TableCell>
                        {u.ativo ? (
                          <span className="text-green-600 dark:text-green-400 flex items-center gap-1 text-sm"><UserCheck className="h-4 w-4" /> Ativo</span>
                        ) : (
                          <span className="text-muted-foreground flex items-center gap-1 text-sm"><UserX className="h-4 w-4" /> Inativo</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(u)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {u.user_id !== user?.id && (
                            <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive h-8 w-8" onClick={() => setDeleteTarget(u)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <Dialog open={showForm} onOpenChange={setShowForm}>
            <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Novo Usuário - EPI</DialogTitle>
                <DialogDescription>Cadastre um usuário para acessar o sistema de Controle de EPI's. Se o usuário já existe no sistema (Palm's), basta informar o e-mail — a senha não será necessária.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Nome Completo *</label>
                  <Input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome do usuário" maxLength={100} />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">E-mail *</label>
                  <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="usuario@empresa.com" maxLength={255} />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Senha (apenas para novos usuários)</label>
                  <Input type="password" value={senha} onChange={e => setSenha(e.target.value)} placeholder="Mínimo 6 caracteres" maxLength={100} />
                  <p className="text-xs text-muted-foreground">Deixe em branco se o usuário já possui conta no sistema.</p>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Perfil *</label>
                  <Select value={role} onValueChange={setRole}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Administrador</SelectItem>
                      <SelectItem value="operador">Segurança</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Filial *</label>
                  <Select value={filialUsuario} onValueChange={(v) => setFilialUsuario(v as Filial | 'ambas')}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="montes_claros">{FILIAL_LABELS.montes_claros}</SelectItem>
                      <SelectItem value="brasilia_minas">{FILIAL_LABELS.brasilia_minas}</SelectItem>
                      <SelectItem value="ambas">Ambas as filiais</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {erro && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">{erro}</p>}
              </div>
              <DialogFooter className="flex-col sm:flex-row gap-2">
                <Button variant="outline" onClick={() => setShowForm(false)} className="w-full sm:w-auto">Cancelar</Button>
                <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto">{saving ? 'Criando...' : 'Cadastrar'}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
            <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Editar Usuário - EPI</DialogTitle>
                <DialogDescription>Atualize os dados do usuário. Deixe a senha em branco para mantê-la.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-sm font-medium">Nome Completo *</label>
                  <Input value={editNome} onChange={e => setEditNome(e.target.value)} maxLength={100} />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">E-mail</label>
                  <Input value={editTarget?.email || ''} disabled />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Nova senha (opcional)</label>
                  <Input type="password" value={editSenha} onChange={e => setEditSenha(e.target.value)} placeholder="Deixe em branco para manter" maxLength={100} />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Perfil *</label>
                  <Select value={editRole} onValueChange={setEditRole}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Administrador</SelectItem>
                      <SelectItem value="operador">Segurança</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Filial *</label>
                  <Select value={editFilial} onValueChange={(v) => setEditFilial(v as Filial | 'ambas')}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="montes_claros">{FILIAL_LABELS.montes_claros}</SelectItem>
                      <SelectItem value="brasilia_minas">{FILIAL_LABELS.brasilia_minas}</SelectItem>
                      <SelectItem value="ambas">Ambas as filiais</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Usuário ativo</label>
                  <Switch checked={editAtivo} onCheckedChange={setEditAtivo} />
                </div>
                {editErro && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">{editErro}</p>}
              </div>
              <DialogFooter className="flex-col sm:flex-row gap-2">
                <Button variant="outline" onClick={() => setEditTarget(null)} className="w-full sm:w-auto">Cancelar</Button>
                <Button onClick={handleEditSave} disabled={editSaving} className="w-full sm:w-auto">{editSaving ? 'Salvando...' : 'Salvar'}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remover usuário do EPI</AlertDialogTitle>
                <AlertDialogDescription>
                  Tem certeza que deseja remover <strong>{deleteTarget?.nome}</strong> ({deleteTarget?.email}) do sistema de EPI? A conta do usuário no sistema geral será mantida.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  {deleting ? 'Removendo...' : 'Remover'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
