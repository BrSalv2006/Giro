import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { DataProvider } from "./context/DataContext.jsx";
import { ModalProvider } from "./context/ModalContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { AppLayout } from "./components/layout/AppLayout.jsx";
import { ProtectedRoute } from "./components/layout/ProtectedRoute.jsx";

const lazyPage = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));

const OverviewPage = lazyPage(() => import("./pages/dashboard/OverviewPage.jsx"), "OverviewPage");
const PedidosPage = lazyPage(() => import("./pages/pedidos/PedidosPage.jsx"), "PedidosPage");
const PriorizacaoPage = lazyPage(
  () => import("./pages/pedidos/PriorizacaoPage.jsx"),
  "PriorizacaoPage",
);
const SprintKanbanPage = lazyPage(
  () => import("./pages/planeamento/SprintKanbanPage.jsx"),
  "SprintKanbanPage",
);
const ProductBacklogPage = lazyPage(
  () => import("./pages/planeamento/ProductBacklogPage.jsx"),
  "ProductBacklogPage",
);
const ProductRoadmapPage = lazyPage(
  () => import("./pages/planeamento/ProductRoadmapPage.jsx"),
  "ProductRoadmapPage",
);
const TeamWorkspacePage = lazyPage(
  () => import("./pages/gestao/TeamWorkspacePage.jsx"),
  "TeamWorkspacePage",
);
const TraceabilityMatrixPage = lazyPage(
  () => import("./pages/gestao/TraceabilityMatrixPage.jsx"),
  "TraceabilityMatrixPage",
);
const LoginPage = lazyPage(() => import("./pages/auth/LoginPage.jsx"), "LoginPage");
const RegisterPage = lazyPage(() => import("./pages/auth/RegisterPage.jsx"), "RegisterPage");
const ForgotPasswordPage = lazyPage(
  () => import("./pages/auth/ForgotPasswordPage.jsx"),
  "ForgotPasswordPage",
);
const ResetPasswordPage = lazyPage(
  () => import("./pages/auth/ResetPasswordPage.jsx"),
  "ResetPasswordPage",
);
const NotificationsPage = lazyPage(
  () => import("./pages/gestao/NotificationsPage.jsx"),
  "NotificationsPage",
);
const AdvancedSearchPage = lazyPage(
  () => import("./pages/pedidos/AdvancedSearchPage.jsx"),
  "AdvancedSearchPage",
);
const TeamSettingsPage = lazyPage(
  () => import("./pages/gestao/TeamSettingsPage.jsx"),
  "TeamSettingsPage",
);
const ProfilePage = lazyPage(() => import("./pages/gestao/ProfilePage.jsx"), "ProfilePage");

// Raiz da aplicação GIRO com providers e rotas protegidas
export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <DataProvider>
            <ModalProvider>
              <Suspense fallback={<div className="min-h-screen bg-bg-page" />}>
                <Routes>
                  {/* Rotas Públicas de Autenticação */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />

                  {/* Rotas Principais Protegidas por Autenticação e RBAC */}
                  <Route
                    element={
                      <ProtectedRoute>
                        <AppLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<OverviewPage />} />

                    <Route path="pedidos" element={<PedidosPage />} />

                    <Route path="priorizacao" element={<PriorizacaoPage />} />

                    <Route path="backlog" element={<ProductBacklogPage />} />

                    <Route path="sprint" element={<SprintKanbanPage />} />

                    <Route path="roadmap" element={<ProductRoadmapPage />} />

                    <Route path="team" element={<TeamWorkspacePage />} />

                    <Route path="rastreabilidade" element={<TraceabilityMatrixPage />} />

                    {/* Rotas Auxiliares e Utilitárias */}
                    <Route path="notificacoes" element={<NotificationsPage />} />
                    <Route path="pesquisa" element={<AdvancedSearchPage />} />
                    <Route path="perfil" element={<ProfilePage />} />
                    <Route path="definicoes" element={<TeamSettingsPage />} />
                  </Route>

                  {/* Rota Fallback / 404 -> Redirecionar para Início */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </ModalProvider>
          </DataProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
