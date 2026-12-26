/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from './api';
import { PublicLayout, WorkspaceLayout } from './components/Layout';
import { AboutPage, HomePage, LoginPage, RegisterPage } from './pages/PublicPages';
import { DashboardPage } from './pages/DashboardPage';
import {
  CertificatesPage,
  CultivationPage,
  LocationPage,
  SoilDetailsPage,
} from './pages/FarmInputPages';
import {
  CropCatalogPage,
  CropDetailPage,
  HistoryPage,
  ProfilePage,
  RainfallAnalysisPage,
  RecommendationsPage,
} from './pages/AnalysisPages';
import type {
  CropRecord,
  FarmerProfile,
  PageRoute,
  RecommendationHistoryRecord,
} from './types';

const PROTECTED_ROUTES = new Set<PageRoute>([
  'dashboard',
  'soil',
  'certificates',
  'location',
  'cultivation',
  'rainfall',
  'recommendations',
  'history',
  'profile',
]);

export default function App() {
  const [route, setRoute] = useState<PageRoute>('home');
  const [prevRoute, setPrevRoute] = useState<PageRoute>('crops');
  const [farmer, setFarmer] = useState<FarmerProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [crops, setCrops] = useState<CropRecord[]>([]);
  const [selectedCropSlug, setSelectedCropSlug] = useState<string | null>(null);
  const [activeHistory, setActiveHistory] = useState<RecommendationHistoryRecord | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ crops: CropRecord[] }>('/api/crops').catch(() => ({ crops: [] })),
      apiRequest<{ farmer: FarmerProfile }>('/api/auth/me').catch(() => null),
    ]).then(([cropRes, meRes]) => {
      if (!active) return;
      setCrops(cropRes.crops);
      if (meRes?.farmer) {
        setFarmer(meRes.farmer);
      }
      setAuthReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const navigate = (next: PageRoute) => {
    if (PROTECTED_ROUTES.has(next) && !farmer) {
      setRoute('login');
      return;
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = (authenticatedFarmer: FarmerProfile) => {
    setFarmer(authenticatedFarmer);
    setRoute('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    }
    setAuthToken(null);
    setFarmer(null);
    setActiveHistory(null);
    setRoute('home');
  };

  const handleSelectCrop = (slug: string) => {
    setPrevRoute(route === 'crop-detail' ? 'crops' : route);
    setSelectedCropSlug(slug);
    setRoute('crop-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenHistory = async (id: number) => {
    try {
      const res = await apiRequest<{ history: RecommendationHistoryRecord }>(
        `/api/recommendations/history/${id}`
      );
      setActiveHistory(res.history);
      setRoute('recommendations');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setRoute('history');
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink-secondary text-sm">
        Loading AgroSense...
      </div>
    );
  }

  const selectedCrop = crops.find((c) => c.slug === selectedCropSlug) || null;
  const isPublicRoute =
    route === 'home' ||
    route === 'about' ||
    route === 'login' ||
    route === 'register' ||
    ((route === 'crops' || route === 'crop-detail') && !farmer);

  if (isPublicRoute || !farmer) {
    return (
      <PublicLayout route={route} farmer={farmer} onNavigate={navigate}>
        {route === 'home' && (
          <HomePage
            crops={crops}
            farmer={farmer}
            onNavigate={navigate}
            onSelectCrop={handleSelectCrop}
          />
        )}
        {route === 'about' && <AboutPage onNavigate={navigate} />}
        {route === 'register' && (
          <RegisterPage onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />
        )}
        {route === 'login' && (
          <LoginPage onAuthSuccess={handleAuthSuccess} onNavigate={navigate} />
        )}
        {route === 'crops' && (
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <CropCatalogPage crops={crops} onSelectCrop={handleSelectCrop} />
          </div>
        )}
        {route === 'crop-detail' && selectedCrop && (
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
            <CropDetailPage crop={selectedCrop} onBack={() => navigate(prevRoute)} />
          </div>
        )}
      </PublicLayout>
    );
  }

  return (
    <WorkspaceLayout
      route={route}
      farmer={farmer}
      onNavigate={navigate}
      onLogout={handleLogout}
    >
      {route === 'dashboard' && (
        <DashboardPage
          onNavigate={navigate}
          onOpenHistory={handleOpenHistory}
          onSelectCrop={handleSelectCrop}
        />
      )}
      {route === 'soil' && <SoilDetailsPage onNavigate={navigate} />}
      {route === 'certificates' && <CertificatesPage />}
      {route === 'location' && <LocationPage onNavigate={navigate} />}
      {route === 'cultivation' && <CultivationPage onNavigate={navigate} />}
      {route === 'rainfall' && <RainfallAnalysisPage onNavigate={navigate} />}
      {route === 'recommendations' && (
        <RecommendationsPage
          activeHistory={activeHistory}
          onHistoryLoaded={setActiveHistory}
          onNavigate={navigate}
          onSelectCrop={handleSelectCrop}
        />
      )}
      {route === 'crops' && <CropCatalogPage crops={crops} onSelectCrop={handleSelectCrop} />}
      {route === 'crop-detail' && selectedCrop && (
        <CropDetailPage crop={selectedCrop} onBack={() => navigate(prevRoute)} />
      )}
      {route === 'history' && <HistoryPage onOpenHistory={handleOpenHistory} />}
      {route === 'profile' && <ProfilePage farmer={farmer} onUpdated={setFarmer} />}
    </WorkspaceLayout>
  );
}
