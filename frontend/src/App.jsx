import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { SystemDialogProvider } from './context/SystemDialogContext';
import ErrorBoundary from './components/ErrorBoundary';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthPage from './pages/AuthPage';
import StudentDashboardPage from './pages/StudentDashboardPage';
import CampusActivityPage from './pages/CampusActivityPage';
import InventoryPage from './pages/InventoryPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AboutUsPage from './pages/AboutUsPage';
import PrivacyTermsPage from './pages/PrivacyTermsPage';
import NotFoundPage from './pages/NotFoundPage';
import { AppLoadingSkeleton } from './components/Skeleton';
import './App.css';

function MainContent() {
  const { role, isAuthenticated, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('student-dashboard');
  const [policyInitialTab, setPolicyInitialTab] = useState('terms');
  const [inventoryTargetOptions, setInventoryTargetOptions] = useState({
    targetItemId: null,
    targetStatus: null,
    dispatchKey: null
  });
  const [activityOptions, setActivityOptions] = useState({
    subTab: 'claims-meetups',
    targetClaimId: null,
    targetTxId: null,
    targetReportId: null,
    targetPostId: null,
    action: null,
    dispatchKey: null
  });
  const [adminOptions, setAdminOptions] = useState({
    initialTab: null,
    targetDisputeId: null,
    dispatchKey: null
  });

  // Parse path, hash, and query string for email & external deep links
  const parseDeepLinkFromLocation = () => {
    const pathname = window.location.pathname.toLowerCase();
    const rawHash = window.location.hash.replace(/^#\/?/, '');
    const [rawHashRoute = '', hashQuery = ''] = rawHash.split('?');
    const hashRoute = rawHashRoute.toLowerCase();

    const params = new URLSearchParams(window.location.search);
    if (hashQuery) {
      const hashParams = new URLSearchParams(hashQuery);
      hashParams.forEach((value, key) => {
        if (!params.has(key)) params.set(key, value);
      });
    }

    if (pathname.includes('/admin') || hashRoute === 'admin') {
      return {
        tab: 'admin-dashboard',
        adminTab: params.get('tab') || null,
        targetDisputeId: params.get('disputeId') || null
      };
    }

    if (pathname.includes('/inventory') || hashRoute === 'inventory') {
      return {
        tab: 'inventory',
        targetItemId: params.get('itemId') || null,
        targetStatus: params.get('status') || null
      };
    }

    if (
      pathname.includes('/activity') ||
      pathname.includes('/campus-activity') ||
      hashRoute === 'activity' ||
      hashRoute === 'campus-activity'
    ) {
      return {
        tab: 'campus-activity',
        subTab: params.get('subTab') || 'claims-meetups',
        targetClaimId: params.get('claimId') || null,
        targetTxId: params.get('txId') || null,
        targetReportId: params.get('reportId') || null,
        targetPostId: params.get('postId') || null,
        action: params.get('action') || null
      };
    }

    if (pathname === '/404' || hashRoute === '404' || hashRoute === 'not-found') {
      return { tab: 'not-found' };
    }

    if (
      pathname.includes('/privacy') ||
      pathname.includes('/terms') ||
      hashRoute === 'privacy' ||
      hashRoute === 'terms'
    ) {
      return {
        tab: 'privacy-terms',
        policyTab: pathname.includes('/privacy') || hashRoute === 'privacy' ? 'privacy' : 'terms'
      };
    }

    if (pathname.includes('/about') || hashRoute === 'about' || hashRoute === 'about-us') {
      return { tab: 'about-us' };
    }

    if (
      (pathname && pathname !== '/' && pathname !== '/index.html') ||
      (hashRoute && hashRoute !== 'home' && hashRoute !== 'dashboard')
    ) {
      return { tab: 'not-found' };
    }

    return null;
  };

  // Navigation dispatcher with optional payload/subtab
  const handleNavigate = (tab, options = 'terms') => {
    if (tab === 'privacy-terms') {
      setPolicyInitialTab(typeof options === 'string' ? options : 'terms');
    } else if (tab === 'inventory') {
      const opts = typeof options === 'object' && options ? options : {};
      setInventoryTargetOptions({
        targetItemId: opts.targetItemId || null,
        targetStatus: opts.targetStatus || null,
        dispatchKey: Date.now() + Math.random()
      });
    } else if (tab === 'campus-activity') {
      const opts = typeof options === 'object' && options ? options : {};
      setActivityOptions({
        subTab: opts.subTab || (typeof options === 'string' && options !== 'terms' ? options : 'claims-meetups'),
        targetClaimId: opts.targetClaimId || null,
        targetTxId: opts.targetTxId || null,
        targetReportId: opts.targetReportId || null,
        targetPostId: opts.targetPostId || null,
        action: opts.action || null,
        dispatchKey: Date.now() + Math.random()
      });
    } else if (tab === 'admin-dashboard') {
      const opts = typeof options === 'object' && options ? options : {};
      setAdminOptions({
        initialTab: opts.initialTab || null,
        targetDisputeId: opts.targetDisputeId || null,
        dispatchKey: Date.now() + Math.random()
      });
    }

    setActiveTab(tab);

    if (tab === 'admin-dashboard') {
      window.history.replaceState(null, '', '/admin');
    } else if (tab === 'inventory') {
      window.history.replaceState(null, '', '#inventory');
    } else if (tab === 'campus-activity') {
      window.history.replaceState(null, '', '#activity');
    } else if (tab === 'about-us') {
      window.history.replaceState(null, '', '#about');
    } else {
      window.history.replaceState(null, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const applyDeepLink = (deepLink) => {
    if (!deepLink) return false;
    const newDispatchKey = Date.now() + Math.random();

    if (deepLink.tab === 'admin-dashboard') {
      setAdminOptions({
        initialTab: deepLink.adminTab,
        targetDisputeId: deepLink.targetDisputeId,
        dispatchKey: newDispatchKey
      });
      setActiveTab('admin-dashboard');
      return true;
    }

    if (deepLink.tab === 'inventory') {
      setInventoryTargetOptions({
        targetItemId: deepLink.targetItemId,
        targetStatus: deepLink.targetStatus,
        dispatchKey: newDispatchKey
      });
      setActiveTab('inventory');
      return true;
    }

    if (deepLink.tab === 'campus-activity') {
      setActivityOptions({
        subTab: deepLink.subTab,
        targetClaimId: deepLink.targetClaimId,
        targetTxId: deepLink.targetTxId,
        targetReportId: deepLink.targetReportId,
        targetPostId: deepLink.targetPostId,
        action: deepLink.action,
        dispatchKey: newDispatchKey
      });
      setActiveTab('campus-activity');
      return true;
    }

    if (deepLink.tab === 'privacy-terms') {
      setPolicyInitialTab(deepLink.policyTab || 'terms');
      setActiveTab('privacy-terms');
      return true;
    }

    if (deepLink.tab === 'not-found' || deepLink.tab === 'about-us') {
      setActiveTab(deepLink.tab);
      return true;
    }

    return false;
  };

  // Support direct route, query parameter, & hash navigation (e.g. /admin?tab=disputes, /activity?action=chat&claimId=..., /inventory?itemId=...)
  useEffect(() => {
    const handleLocation = () => {
      const deepLink = parseDeepLinkFromLocation();
      applyDeepLink(deepLink);
    };
    handleLocation();
    window.addEventListener('hashchange', handleLocation);
    window.addEventListener('popstate', handleLocation);
    return () => {
      window.removeEventListener('hashchange', handleLocation);
      window.removeEventListener('popstate', handleLocation);
    };
  }, []);

  if (loading) {
    return <AppLoadingSkeleton />;
  }

  // If user is not authenticated, render the centered AuthPage with smooth transitions
  if (!isAuthenticated) {
    const isAdminRoute = window.location.pathname.toLowerCase().includes('/admin') || window.location.hash.toLowerCase().includes('admin');
    return (
      <AuthPage
        defaultView="login"
        isAdminInitial={isAdminRoute}
        onAuthSuccess={(loggedUser) => {
          const deepLink = parseDeepLinkFromLocation();
          if (deepLink && (deepLink.tab !== 'admin-dashboard' || loggedUser.role === 'admin')) {
            applyDeepLink(deepLink);
            return;
          }
          setActiveTab(loggedUser.role === 'admin' ? 'admin-dashboard' : 'student-dashboard');
          if (loggedUser.role === 'admin') {
            window.history.replaceState(null, '', '/admin');
          }
        }}
      />
    );
  }

  // When logged in, evaluate active tab with fallback to 404
  const knownTabs = ['student-dashboard', 'campus-activity', 'inventory', 'admin-dashboard', 'about-us', 'privacy-terms'];
  const currentTab = !knownTabs.includes(activeTab)
    ? 'not-found'
    : activeTab === 'about-us' || activeTab === 'privacy-terms' || activeTab === 'inventory' || activeTab === 'campus-activity'
    ? activeTab
    : role === 'admin'
    ? 'admin-dashboard'
    : activeTab;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-blue-600 selection:text-white transition-colors duration-200">
      <Navbar activeTab={currentTab} setActiveTab={handleNavigate} />

      <main className="flex-1">
        {currentTab === 'student-dashboard' && (
          <StudentDashboardPage onNavigateToTab={handleNavigate} />
        )}

        {currentTab === 'campus-activity' && (
          <CampusActivityPage
            initialTab={activityOptions.subTab}
            targetClaimId={activityOptions.targetClaimId}
            targetTxId={activityOptions.targetTxId}
            targetReportId={activityOptions.targetReportId}
            targetPostId={activityOptions.targetPostId}
            targetAction={activityOptions.action}
            dispatchKey={activityOptions.dispatchKey}
            onNavigateToTab={handleNavigate}
          />
        )}

        {currentTab === 'inventory' && (
          <InventoryPage
            onNavigateToTab={handleNavigate}
            targetItemId={inventoryTargetOptions.targetItemId}
            targetStatus={inventoryTargetOptions.targetStatus}
            dispatchKey={inventoryTargetOptions.dispatchKey}
          />
        )}

        {currentTab === 'admin-dashboard' && (
          <AdminDashboardPage
            initialTab={adminOptions.initialTab}
            targetDisputeId={adminOptions.targetDisputeId}
            dispatchKey={adminOptions.dispatchKey}
          />
        )}

        {currentTab === 'about-us' && (
          <AboutUsPage
            onNavigateBack={() =>
              handleNavigate(role === 'admin' ? 'admin-dashboard' : 'student-dashboard')
            }
          />
        )}

        {currentTab === 'privacy-terms' && (
          <PrivacyTermsPage
            initialTab={policyInitialTab}
            onNavigateBack={() =>
              handleNavigate(role === 'admin' ? 'admin-dashboard' : 'student-dashboard')
            }
          />
        )}

        {currentTab === 'not-found' && (
          <NotFoundPage
            onNavigateHome={() =>
              handleNavigate(role === 'admin' ? 'admin-dashboard' : 'student-dashboard')
            }
            onNavigateToTab={handleNavigate}
          />
        )}
      </main>

      <Footer onNavigateToTab={handleNavigate} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ThemeProvider>
          <SystemDialogProvider>
            <MainContent />
          </SystemDialogProvider>
        </ThemeProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
