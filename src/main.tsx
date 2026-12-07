import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, RouterProvider, type RouteObject } from 'react-router';
import './index.css';
import './question/question.css';
import { SITE } from './config/site';
import { AuthProvider } from './core/auth';
import { FEATURES } from './features/registry';
import { AppShell } from './shell/AppShell';
import { DashboardPage } from './shell/DashboardPage';
import { LandingPage } from './shell/LandingPage';
import { FeatureGate, NotFoundPage } from './shell/pages';
import { AboutPage } from './shell/AboutPage';

document.title = SITE.name;

/* 不支援 field-sizing 的瀏覽器（較舊的 Safari、Firefox）：輸入時讓多行輸入框跟著內容長高 */
if (!CSS.supports('field-sizing', 'content')) {
  const fit = (t: HTMLTextAreaElement) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 4}px`; };
  document.addEventListener('input', (e) => { if (e.target instanceof HTMLTextAreaElement) fit(e.target); });
  document.addEventListener('focusin', (e) => { if (e.target instanceof HTMLTextAreaElement) fit(e.target); });
}

// 每個功能模組的路由都從登記處自動產生，新增功能不用改這裡
const featureRoutes: RouteObject[] = FEATURES.map((f) => ({
  path: f.id,
  element: <FeatureGate feature={f} />,
  children: f.routes ?? [],
}));

// 用 hash 路由（#/tests），靜態網站（GitHub Pages）重新整理也不會 404
const router = createHashRouter([
  // 形象頁：不套用側欄外殼
  { path: '/', element: <LandingPage /> },
  {
    element: <AppShell />,
    children: [
      { path: 'dashboard', element: <DashboardPage /> },
      ...featureRoutes,
      { path: 'about', element: <AboutPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
