import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { NewsStoreProvider } from './context/NewsStoreContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { ToastContainer } from './components/ui/ToastContainer';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { HomePage } from './pages/HomePage';

const ArticleDetailPage = lazy(() =>
  import('./pages/ArticleDetailPage').then((m) => ({ default: m.ArticleDetailPage }))
);
const CategoryPage = lazy(() =>
  import('./pages/CategoryPage').then((m) => ({ default: m.CategoryPage }))
);
const TopicsPage = lazy(() =>
  import('./pages/TopicsPage').then((m) => ({ default: m.TopicsPage }))
);
const TopicDetailPage = lazy(() =>
  import('./pages/TopicDetailPage').then((m) => ({ default: m.TopicDetailPage }))
);
const ComparePage = lazy(() =>
  import('./pages/ComparePage').then((m) => ({ default: m.ComparePage }))
);
const BlindspotPage = lazy(() =>
  import('./pages/BlindspotPage').then((m) => ({ default: m.BlindspotPage }))
);
const SourcesPage = lazy(() =>
  import('./pages/SourcesPage').then((m) => ({ default: m.SourcesPage }))
);
const SourceDetailPage = lazy(() =>
  import('./pages/SourceDetailPage').then((m) => ({ default: m.SourceDetailPage }))
);
const SearchPage = lazy(() =>
  import('./pages/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const DigestPage = lazy(() =>
  import('./pages/DigestPage').then((m) => ({ default: m.DigestPage }))
);
const ForYouPage = lazy(() =>
  import('./pages/ForYouPage').then((m) => ({ default: m.ForYouPage }))
);
const AboutPage = lazy(() =>
  import('./pages/InstitutionalPages').then((m) => ({ default: m.AboutPage }))
);
const EditorialPolicyPage = lazy(() =>
  import('./pages/InstitutionalPages').then((m) => ({ default: m.EditorialPolicyPage }))
);
const ContactPage = lazy(() =>
  import('./pages/InstitutionalPages').then((m) => ({ default: m.ContactPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/InstitutionalPages').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('./pages/InstitutionalPages').then((m) => ({ default: m.TermsPage }))
);
const AdminDashboard = lazy(() =>
  import('./admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const RouteFallback: React.FC = () => (
  <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-16">
    <div className="h-48 bg-[#111111] border border-[#242424] rounded-xl animate-pulse" />
  </div>
);

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <PublicLayout>
    <Suspense fallback={<RouteFallback />}>{children}</Suspense>
  </PublicLayout>
);

export default function App() {
  return (
    <ErrorBoundary>
      <NewsStoreProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route
              path="/"
              element={
                <PublicRoute>
                  <HomePage />
                </PublicRoute>
              }
            />
            <Route
              path="/article/:id"
              element={
                <PublicRoute>
                  <ArticleDetailPage />
                </PublicRoute>
              }
            />
            <Route
              path="/category/:slug"
              element={
                <PublicRoute>
                  <CategoryPage />
                </PublicRoute>
              }
            />
            <Route
              path="/topics"
              element={
                <PublicRoute>
                  <TopicsPage />
                </PublicRoute>
              }
            />
            <Route
              path="/topics/:slug"
              element={
                <PublicRoute>
                  <TopicDetailPage />
                </PublicRoute>
              }
            />
            <Route
              path="/compare"
              element={
                <PublicRoute>
                  <ComparePage />
                </PublicRoute>
              }
            />
            <Route
              path="/compare/:eventId"
              element={
                <PublicRoute>
                  <ComparePage />
                </PublicRoute>
              }
            />
            <Route
              path="/blindspot"
              element={
                <PublicRoute>
                  <BlindspotPage />
                </PublicRoute>
              }
            />
            <Route
              path="/sources"
              element={
                <PublicRoute>
                  <SourcesPage />
                </PublicRoute>
              }
            />
            <Route
              path="/sources/:id"
              element={
                <PublicRoute>
                  <SourceDetailPage />
                </PublicRoute>
              }
            />
            <Route
              path="/search"
              element={
                <PublicRoute>
                  <SearchPage />
                </PublicRoute>
              }
            />
            <Route
              path="/digest"
              element={
                <PublicRoute>
                  <DigestPage />
                </PublicRoute>
              }
            />
            <Route
              path="/for-you"
              element={
                <PublicRoute>
                  <ForYouPage />
                </PublicRoute>
              }
            />
            <Route
              path="/about"
              element={
                <PublicRoute>
                  <AboutPage />
                </PublicRoute>
              }
            />
            <Route
              path="/editorial-policy"
              element={
                <PublicRoute>
                  <EditorialPolicyPage />
                </PublicRoute>
              }
            />
            <Route
              path="/contact"
              element={
                <PublicRoute>
                  <ContactPage />
                </PublicRoute>
              }
            />
            <Route
              path="/privacy"
              element={
                <PublicRoute>
                  <PrivacyPage />
                </PublicRoute>
              }
            />
            <Route
              path="/terms"
              element={
                <PublicRoute>
                  <TermsPage />
                </PublicRoute>
              }
            />
            <Route
              path="/admin/*"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <AdminDashboard />
                </Suspense>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastContainer />
        </BrowserRouter>
      </NewsStoreProvider>
    </ErrorBoundary>
  );
}
