import React, { Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { AdminLayout } from './layouts/AdminLayout';
import { ToastContainer } from './components/common/Toast';
import { SplashScreen } from './components/common/SplashScreen';

// Code-split Lazy Loaded Pages
const LoginPage = lazy(() =>
  import('./pages/Auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const DashboardOverview = lazy(() =>
  import('./pages/Dashboard/DashboardOverview').then((m) => ({ default: m.DashboardOverview }))
);
const ReservationsPage = lazy(() =>
  import('./pages/Reservations/ReservationsPage').then((m) => ({ default: m.ReservationsPage }))
);
const ReservationDetailsPage = lazy(() =>
  import('./pages/Reservations/ReservationDetailsPage').then((m) => ({ default: m.ReservationDetailsPage }))
);
const UnitsPage = lazy(() =>
  import('./pages/Units/UnitsPage').then((m) => ({ default: m.UnitsPage }))
);
const PricingPage = lazy(() =>
  import('./pages/Pricing/PricingPage').then((m) => ({ default: m.PricingPage }))
);
const RegionsPage = lazy(() =>
  import('./pages/Regions/RegionsPage').then((m) => ({ default: m.RegionsPage }))
);
const ContractorApprovalsPage = lazy(() =>
  import('./pages/Contractors/ContractorApprovalsPage').then((m) => ({ default: m.ContractorApprovalsPage }))
);
const ContractorsDirectoryPage = lazy(() =>
  import('./pages/Contractors/ContractorsDirectoryPage').then((m) => ({ default: m.ContractorsDirectoryPage }))
);
const TrainingQuestionnairePage = lazy(() =>
  import('./pages/Training/TrainingQuestionnairePage').then((m) => ({ default: m.TrainingQuestionnairePage }))
);
const InstallationsQcPage = lazy(() =>
  import('./pages/Installations/InstallationsQcPage').then((m) => ({ default: m.InstallationsQcPage }))
);
const CustomersPage = lazy(() =>
  import('./pages/Customers/CustomersPage').then((m) => ({ default: m.CustomersPage }))
);
const SchedulingPage = lazy(() =>
  import('./pages/Scheduling/SchedulingPage').then((m) => ({ default: m.SchedulingPage }))
);
const InquiriesChatbotPage = lazy(() =>
  import('./pages/Chatbot/InquiriesChatbotPage').then((m) => ({ default: m.InquiriesChatbotPage }))
);
const SupportRequestsPage = lazy(() =>
  import('./pages/Support/SupportRequestsPage').then((m) => ({ default: m.SupportRequestsPage }))
);
const PopularTopicsPage = lazy(() =>
  import('./pages/Support/PopularTopicsPage').then((m) => ({ default: m.PopularTopicsPage }))
);
const InvestorOverviewPage = lazy(() =>
  import('./pages/Investors/InvestorOverviewPage').then((m) => ({ default: m.InvestorOverviewPage }))
);
const InvestorsPage = lazy(() =>
  import('./pages/Investors/InvestorsPage').then((m) => ({ default: m.InvestorsPage }))
);
const AllocationRequestsPage = lazy(() =>
  import('./pages/Investors/AllocationRequestsPage').then((m) => ({ default: m.AllocationRequestsPage }))
);
const FundingRoundPage = lazy(() =>
  import('./pages/Investors/FundingRoundPage').then((m) => ({ default: m.FundingRoundPage }))
);
const DataRoomPage = lazy(() =>
  import('./pages/Investors/DataRoomPage').then((m) => ({ default: m.DataRoomPage }))
);
const UsersRolesPage = lazy(() =>
  import('./pages/Administration/UsersRolesPage').then((m) => ({ default: m.UsersRolesPage }))
);
const AdminProfilePage = lazy(() =>
  import('./pages/Administration/AdminProfilePage').then((m) => ({ default: m.AdminProfilePage }))
);
const PaymentsPage = lazy(() =>
  import('./pages/Administration/PaymentsPage').then((m) => ({ default: m.PaymentsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/System/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

// Loading Fallback with Skeleton Placeholder (also signals initial splash when suspended)
const PageLoader = ({ onSuspendChange }) => {
  useEffect(() => {
    onSuspendChange?.(1);
    return () => onSuspendChange?.(-1);
  }, [onSuspendChange]);

  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded-xl w-64" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
        ))}
      </div>
      <div className="h-96 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
    </div>
  );
};

const isPageRefresh = (() => {
  try {
    const navEntry = performance.getEntriesByType?.('navigation')?.[0];
    if (navEntry?.type) return navEntry.type === 'reload';
    return performance?.navigation?.type === 1;
  } catch {
    return false;
  }
})();

// Protected Route Layout: Redirects to /login if not authenticated
const ProtectedLayout = () => {
  const { isAuthenticated, authLoading } = useApp();
  if (authLoading) {
    return isPageRefresh ? null : (
      <div className="p-8">
        <PageLoader />
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <AdminLayout />;
};

// Public Login Route: Redirects to / if already authenticated
const PublicLoginRoute = ({ onSuspendChange }) => {
  const { isAuthenticated, authLoading } = useApp();
  if (authLoading) {
    return isPageRefresh ? null : (
      <div className="p-8">
        <PageLoader />
      </div>
    );
  }
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return (
    <Suspense fallback={<PageLoader onSuspendChange={onSuspendChange} />}>
      <LoginPage />
    </Suspense>
  );
};

const SplashOverlay = ({ suspenseCount }) => {
  const { authLoading } = useApp();
  const [showSplash, setShowSplash] = useState(isPageRefresh);
  const [minDelayDone, setMinDelayDone] = useState(false);

  useEffect(() => {
    if (!isPageRefresh) return;
    const t = setTimeout(() => setMinDelayDone(true), 450);
    return () => clearTimeout(t);
  }, []);

  if (!showSplash) return null;

  const isReady = !authLoading && minDelayDone && suspenseCount === 0;

  return (
    <SplashScreen
      isReady={isReady}
      onComplete={() => setShowSplash(false)}
    />
  );
};

export default function App() {
  const [suspenseCount, setSuspenseCount] = useState(0);
  const handleSuspendChange = React.useCallback((delta) => {
    setSuspenseCount((c) => Math.max(0, c + delta));
  }, []);
  const loaderFallback = <PageLoader onSuspendChange={handleSuspendChange} />;

  return (
    <AppProvider>
      <SplashOverlay suspenseCount={suspenseCount} />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          {/* Public Login Route */}
          <Route path="/login" element={<PublicLoginRoute onSuspendChange={handleSuspendChange} />} />

          {/* Protected Console Routes */}
          <Route path="/" element={<ProtectedLayout />}>
            <Route
              index
              element={
                <Suspense fallback={loaderFallback}>
                  <DashboardOverview />
                </Suspense>
              }
            />
            <Route
              path="reservations"
              element={
                <Suspense fallback={loaderFallback}>
                  <ReservationsPage />
                </Suspense>
              }
            />
            <Route
              path="reservations/:id"
              element={
                <Suspense fallback={loaderFallback}>
                  <ReservationDetailsPage />
                </Suspense>
              }
            />
            <Route
              path="units"
              element={
                <Suspense fallback={loaderFallback}>
                  <UnitsPage />
                </Suspense>
              }
            />
            <Route
              path="pricing"
              element={
                <Suspense fallback={loaderFallback}>
                  <PricingPage />
                </Suspense>
              }
            />
            <Route
              path="regions"
              element={
                <Suspense fallback={loaderFallback}>
                  <RegionsPage />
                </Suspense>
              }
            />
            <Route
              path="contractor-approvals"
              element={
                <Suspense fallback={loaderFallback}>
                  <ContractorApprovalsPage />
                </Suspense>
              }
            />
            <Route
              path="contractors"
              element={
                <Suspense fallback={loaderFallback}>
                  <ContractorsDirectoryPage />
                </Suspense>
              }
            />
            <Route
              path="training-questionnaire"
              element={
                <Suspense fallback={loaderFallback}>
                  <TrainingQuestionnairePage />
                </Suspense>
              }
            />
            <Route
              path="installations-qc"
              element={
                <Suspense fallback={loaderFallback}>
                  <InstallationsQcPage />
                </Suspense>
              }
            />
            <Route
              path="customers"
              element={
                <Suspense fallback={loaderFallback}>
                  <CustomersPage />
                </Suspense>
              }
            />
            <Route
              path="scheduling"
              element={
                <Suspense fallback={loaderFallback}>
                  <SchedulingPage />
                </Suspense>
              }
            />
            <Route
              path="inquiries-chatbot"
              element={
                <Suspense fallback={loaderFallback}>
                  <InquiriesChatbotPage />
                </Suspense>
              }
            />
            <Route
              path="support-requests"
              element={
                <Suspense fallback={loaderFallback}>
                  <SupportRequestsPage />
                </Suspense>
              }
            />
            <Route
              path="popular-topics"
              element={
                <Suspense fallback={loaderFallback}>
                  <PopularTopicsPage />
                </Suspense>
              }
            />
            {/* Investors Section Routes */}
            {/* <Route
              path="investor-overview"
              element={
                <Suspense fallback={loaderFallback}>
                  <InvestorOverviewPage />
                </Suspense>
              }
            /> */}
            <Route
              path="investors"
              element={
                <Suspense fallback={loaderFallback}>
                  <InvestorsPage />
                </Suspense>
              }
            />
            <Route
              path="allocation-requests"
              element={
                <Suspense fallback={loaderFallback}>
                  <AllocationRequestsPage />
                </Suspense>
              }
            />
            <Route
              path="funding-round"
              element={
                <Suspense fallback={loaderFallback}>
                  <FundingRoundPage />
                </Suspense>
              }
            />
            <Route
              path="data-room"
              element={
                <Suspense fallback={loaderFallback}>
                  <DataRoomPage />
                </Suspense>
              }
            />
            <Route
              path="users-roles"
              element={
                <Suspense fallback={loaderFallback}>
                  <UsersRolesPage />
                </Suspense>
              }
            />
            <Route
              path="admin-profile"
              element={
                <Suspense fallback={loaderFallback}>
                  <AdminProfilePage />
                </Suspense>
              }
            />
            <Route
              path="payments"
              element={
                <Suspense fallback={loaderFallback}>
                  <PaymentsPage />
                </Suspense>
              }
            />
            <Route
              path="settings"
              element={
                <Suspense fallback={loaderFallback}>
                  <SettingsPage />
                </Suspense>
              }
            />
            {/* Catch-all redirect to Dashboard */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <ToastContainer />
    </AppProvider>
  );
}
