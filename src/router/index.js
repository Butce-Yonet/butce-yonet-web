import { createRouter, createWebHistory } from "vue-router"
import authService from "@/services/auth.service";
import state from '@/store'
import i18n from '@/locales'

let consentCheckInProgress = false;

import AppLayout from '@/components/layout/AppLayout.vue';
import Default from '@/pages/dashboard/index.vue';
import Reports from '@/pages/reports/index.vue';
import Transactions from '@/pages/transactions/index.vue';
import Labels from '@/pages/labels/index.vue';
import Subscriptions from '@/pages/subscriptions/index.vue';
import Goals from '@/pages/goals/index.vue';
import Budgets from '@/pages/budgets/index.vue';
import BudgetDetail from '@/pages/budgets/detail.vue';
import Calendar from '@/pages/calendar/index.vue';
import Profile from '@/pages/profile/index.vue';
import Wrapped from '@/pages/wrapped/index.vue';
import FinancialHealth from '@/pages/financial-health/index.vue';
import WrappedShared from '@/pages/wrapped/shared.vue';
import Callback from '@/pages/auth/callback.vue';
import Error401 from '@/pages/error/error401.vue';
import Error404 from '@/pages/error/error404.vue';

const routes = [
  {
    path: '/',
    component: AppLayout,
    children: [
      { path: '', name: 'dashboard', component: Default, meta: { title: 'menu.home' } },
      { path: '/transactions', name: 'transactions', component: Transactions, meta: { title: 'menu.transactions' } },
      { path: '/reports', name: 'reports', component: Reports, meta: { title: 'menu.reports' } },
      { path: '/labels', name: 'labels', component: Labels, meta: { title: 'menu.labels' } },
      { path: '/calendar', name: 'calendar', component: Calendar, meta: { title: 'menu.calendar' } },
      { path: '/subscriptions', name: 'subscriptions', component: Subscriptions, meta: { title: 'menu.bills' } },
      { path: '/goals', name: 'goals', component: Goals, meta: { title: 'menu.goals' } },
      { path: '/budgets', name: 'budgets', component: Budgets, meta: { title: 'menu.budgets' } },
      { path: '/budgets/:id(\\d+)', name: 'budget-detail', component: BudgetDetail, meta: { title: 'menu.budgets' } },
      { path: '/profile', name: 'profile', component: Profile, meta: { title: 'menu.profile' } },
      { path: '/wrapped/:year(\\d{4})', name: 'wrapped', component: Wrapped, meta: { title: 'wrapped.menuTitle' } },
      { path: '/financial-health', name: 'financial-health', component: FinancialHealth, meta: { title: 'menu.financialHealth' } },
    ]
  },
  // Paylaşılan yıllık özet: oturum gerektirmez (token 22 karakter base64url, yıl rotasıyla çakışmaz).
  {
    path: '/wrapped/:token([A-Za-z0-9_-]{22})',
    name: 'wrapped-shared',
    component: WrappedShared,
    meta: { public: true }
  },
  {
    path: '/auth/callback',
    name: 'auth-callback',
    component: Callback
  },
  {
    path: '/auth/failed',
    name: 'auth-failed',
    component: Error401
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: Error404
  }
]
const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  }
});

const whiteList = [
  '/auth/callback',
  '/auth/failed'
]

router.beforeEach(async (to, from, next) => {
  if (!whiteList.includes(to.path) && !to.meta?.public) {
    if (!authService.isAuthenticated()) {
      // Deep link (ör. bildirimden /wrapped/2026): girişten sonra aynı sayfaya dönülür.
      if (to.fullPath !== '/') authService.setPostLoginRedirect(to.fullPath);
      authService.redirectToLogin();
      return;
    }

    if (!consentCheckInProgress && state.getters['consent/hasPending'] === false) {
      consentCheckInProgress = true;
      try {
        const language = localStorage.getItem('currentLanguage') || 'en';
        const [res1, res2, res4] = await Promise.all([
          authService.checkConsent(1, language),
          authService.checkConsent(2, language),
          authService.checkConsent(4, language),
        ]);

        const outdated = [];
        if (res1?.isSuccess && res1.data && !res1.data.isUpToDate) {
          outdated.push({ type: 1, content: res1.data.content, language });
        }
        if (res2?.isSuccess && res2.data && !res2.data.isUpToDate) {
          outdated.push({ type: 2, content: res2.data.content, language });
        }
        if (res4?.isSuccess && res4.data && !res4.data.isUpToDate) {
          outdated.push({ type: 4, content: res4.data.content, language });
        }

        if (outdated.length > 0) {
          state.dispatch('consent/setPending', { consents: outdated, total: outdated.length });
        }
      } catch {
        // consent check hatası navigasyonu engellemesin
      } finally {
        consentCheckInProgress = false;
      }
    }
  }

  next();
});


router.afterEach((to) => {
  if (to.meta?.public) return; // Public sayfa başlığını kendisi belirler.
  const key = to.meta?.title;
  const appName = 'Bütçe Yönet';
  document.title = key ? `${i18n.global.t(key)} · ${appName}` : appName;
});

export default router