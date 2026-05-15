import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { DataProvider } from "@/contexts/DataContext";
import { AppLayout } from "@/components/layout/AppLayout";
import { AdminLayout } from "@/components/layout/AdminLayout";
import Login from "./pages/Login";
import Hub from "./pages/Hub";
import Dashboard from "./pages/Dashboard";
import Celulares from "./pages/Celulares";
import DetalheCelular from "./pages/DetalheCelular";
import TrocasDoDia from "./pages/TrocasDoDia";
import NovaMovimentacao from "./pages/NovaMovimentacao";
import PadraoDiario from "./pages/PadraoDiario";
import Manutencao from "./pages/Manutencao";
import CadastrarCelulares from "./pages/CadastrarCelulares";
import GerenciarUsuarios from "./pages/GerenciarUsuarios";
import CadastrarColaboradores from "./pages/CadastrarColaboradores";
import Historicos from "./pages/Historicos";
import Validacao from "./pages/Validacao";
import RelatorioValidacoes from "./pages/RelatorioValidacoes";
import CadastrarSetores from "./pages/CadastrarSetores";
import ResetPassword from "./pages/ResetPassword";
import ForgotPassword from "./pages/ForgotPassword";
import LoginEpi from "./pages/epi/LoginEpi";
import EpiDashboard from "./pages/epi/EpiDashboard";
import EstoqueEpi from "./pages/epi/EstoqueEpi";
import GerenciarUsuariosEpi from "./pages/epi/GerenciarUsuariosEpi";
import CadastroEpi from "./pages/epi/CadastroEpi";
import EntregasEpi from "./pages/epi/EntregasEpi";
import VencimentosEpi from "./pages/epi/VencimentosEpi";
import RelatoriosEpi from "./pages/epi/RelatoriosEpi";
import AssinaturasEpi from "./pages/epi/AssinaturasEpi";
import ConfiguracoesEpi from "./pages/epi/ConfiguracoesEpi";
import EstoqueTamanhos from "./pages/epi/EstoqueTamanhos";
import Extintores from "./pages/epi/Extintores";
import ValidarExtintor from "./pages/epi/ValidarExtintor";
import Hidrantes from "./pages/epi/Hidrantes";
import ValidarHidrante from "./pages/epi/ValidarHidrante";
import { EpiLayout } from "./components/layout/EpiLayout";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Sonner />
      <AuthProvider>
        <DataProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/" element={<Navigate to="/hub" replace />} />
              <Route path="/hub" element={<Hub />} />
              <Route path="/epi/login" element={<LoginEpi />} />
              <Route path="/epi/validar/:id" element={<ValidarExtintor />} />
              <Route path="/epi/validar-hidrante/:id" element={<ValidarHidrante />} />
              <Route element={<EpiLayout />}>
                <Route path="/epi/dashboard" element={<EpiDashboard />} />
                <Route path="/epi/estoque" element={<EstoqueEpi />} />
                <Route path="/epi/estoque-tamanhos" element={<EstoqueTamanhos />} />
                <Route path="/epi/extintores" element={<Extintores />} />
                <Route path="/epi/hidrantes" element={<Hidrantes />} />
                <Route path="/epi/cadastro" element={<CadastroEpi />} />
                <Route path="/epi/entregas" element={<EntregasEpi />} />
                <Route path="/epi/vencimentos" element={<VencimentosEpi />} />
                <Route path="/epi/relatorios" element={<RelatoriosEpi />} />
                <Route path="/epi/assinaturas" element={<AssinaturasEpi />} />
                <Route path="/epi/admin/usuarios" element={<GerenciarUsuariosEpi />} />
                <Route path="/epi/admin/configuracoes" element={<ConfiguracoesEpi />} />
              </Route>
              <Route element={<AppLayout />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/celulares" element={<Celulares />} />
                <Route path="/celulares/:id" element={<DetalheCelular />} />
                <Route path="/trocas" element={<TrocasDoDia />} />
                <Route path="/nova-movimentacao" element={<NovaMovimentacao />} />
                <Route path="/padrao-diario" element={<PadraoDiario />} />
                <Route element={<AdminLayout />}>
                  <Route path="/admin/celulares" element={<CadastrarCelulares />} />
                  <Route path="/admin/colaboradores" element={<CadastrarColaboradores />} />
                  <Route path="/admin/usuarios" element={<GerenciarUsuarios />} />
                  <Route path="/admin/historicos" element={<Historicos />} />
                  <Route path="/admin/validacao" element={<Validacao />} />
                  <Route path="/admin/validacao/relatorio" element={<RelatorioValidacoes />} />
                  <Route path="/admin/setores" element={<CadastrarSetores />} />
                  <Route path="/manutencao" element={<Manutencao />} />
                </Route>
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
