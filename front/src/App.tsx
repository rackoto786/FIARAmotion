import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider as CustomThemeProvider } from "@/contexts/ThemeContext";
import { MainLayout } from "@/components/layout/MainLayout";
import { Loader2 } from "lucide-react";
import { ConfirmProvider } from "@/contexts/ConfirmContext";

// Lazy load pages
const Index = lazy(() => import("./pages/Index"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const PendingApproval = lazy(() => import("./pages/PendingApproval"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Vehicles = lazy(() => import("./pages/Vehicles"));
const Drivers = lazy(() => import("./pages/Drivers"));
const Maintenance = lazy(() => import("./pages/Maintenance"));
const MaintenanceReports = lazy(() => import("./pages/MaintenanceReports"));
const MaintenanceArchives = lazy(() => import("./pages/MaintenanceArchives"));
const Fuel = lazy(() => import("./pages/Fuel"));
const FuelRecharge = lazy(() => import("./pages/FuelRecharge"));
const FuelYearEndStats = lazy(() => import("./pages/FuelYearEndStats"));
const FuelRecap = lazy(() => import("./pages/FuelRecap"));
const Missions = lazy(() => import("./pages/Missions"));
const MissionHistory = lazy(() => import("./pages/MissionHistory"));
const Planning = lazy(() => import("./pages/Planning"));
const Reports = lazy(() => import("./pages/Reports"));
const Settings = lazy(() => import("./pages/Settings"));
const Compliance = lazy(() => import("./pages/Compliance"));
const NotFound = lazy(() => import("./pages/NotFound"));
const SuiviGPS = lazy(() => import("./pages/SuiviGPS"));

const queryClient = new QueryClient();

const LoadingFallback = () => (
  <div className="flex min-h-screen items-center justify-center bg-background">
    <div className="flex flex-col items-center gap-2">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">Chargement...</p>
    </div>
  </div>
);

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth(); // Loading state from AuthContext

  if (isLoading) {
    return <LoadingFallback />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Suspense fallback={<LoadingFallback />}>{children}</Suspense>;
};

// Route accessible uniquement à certains rôles
const RoleProtectedRoute = ({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles: string[];
}) => {
  const { user, isLoading } = useAuth();

  if (isLoading) return <LoadingFallback />;
  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Suspense fallback={<LoadingFallback />}>{children}</Suspense>;
};

const FUEL_ROLES = ['admin', 'technician', 'direction'];

const PublicRoute = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<LoadingFallback />}>{children}</Suspense>
);

const router = createBrowserRouter([
  {
    path: "/",
    element: <PublicRoute><Index /></PublicRoute>,
  },
  {
    path: "/login",
    element: <PublicRoute><Login /></PublicRoute>,
  },
  {
    path: "/register",
    element: <PublicRoute><Register /></PublicRoute>,
  },
  {
    path: "/pending-approval",
    element: <PublicRoute><PendingApproval /></PublicRoute>,
  },
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: "dashboard",
        element: <Dashboard />,
      },
      {
        path: "vehicles",
        element: <Vehicles />,
      },
      {
        path: "drivers",
        element: <Drivers />,
      },
      {
        path: "maintenance",
        children: [
          { index: true, element: <Maintenance /> },
          { path: "reports", element: <MaintenanceReports /> },
          { path: "archives", element: <MaintenanceArchives /> },
        ]
      },
      {
        path: "fuel",
        element: <RoleProtectedRoute allowedRoles={FUEL_ROLES}><Fuel /></RoleProtectedRoute>,
      },
      {
        path: "fuel/year-end",
        element: <RoleProtectedRoute allowedRoles={FUEL_ROLES}><FuelYearEndStats /></RoleProtectedRoute>,
      },
      {
        path: "fuel/recap",
        element: <RoleProtectedRoute allowedRoles={FUEL_ROLES}><FuelRecap /></RoleProtectedRoute>,
      },
      {
        path: "fuel/recharge",
        element: <RoleProtectedRoute allowedRoles={FUEL_ROLES}><FuelRecharge /></RoleProtectedRoute>,
      },
      {
        path: "suivi-gps",
        element: <RoleProtectedRoute allowedRoles={['admin', 'technician']}><SuiviGPS /></RoleProtectedRoute>,
      },
      {
        path: "missions",
        element: <Missions />,
      },
      {
        path: "missions/history",
        element: <MissionHistory />,
      },
      {
        path: "planning",
        element: <Planning />,
      },
      {
        path: "reports",
        element: <Reports />,
      },
      {
        path: "settings",
        element: <Settings />,
      },
      {
        path: "compliance",
        element: <Compliance />,
      },
    ],
  },
  {
    path: "*",
    element: <PublicRoute><NotFound /></PublicRoute>,
  },
], {
  future: {
    v7_startTransition: true,
    v7_relativeSplatPath: true,
    v7_fetcherPersist: true,
    v7_normalizeFormMethod: true,
    v7_partialHydration: true,
    v7_skipActionErrorRevalidation: true,
  } as any,
});


const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <ConfirmProvider>
        <CustomThemeProvider>
          <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <RouterProvider
                router={router}
                future={{
                  v7_startTransition: true,
                }}
              />
            </TooltipProvider>
          </ThemeProvider>
        </CustomThemeProvider>
      </ConfirmProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
