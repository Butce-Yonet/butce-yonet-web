import { formatMoney, intlLocale } from '@/utils/format';

// Finansal sağlık skoru yardımcıları. Hesaplama sunucuda; burada yalnızca gösterim.
// Bkz. api docs/financial-health-score-web-integration.md.

export const COMPONENT_CODES = ['SAVINGS_RATE', 'BUDGET_ADHERENCE', 'SAVINGS_CUSHION', 'CASH_FLOW', 'TRACKING'];
export const ACTION_CODES = [
    'ADD_INCOME', 'BUDGET_EXCEEDED', 'LABEL_TRANSACTIONS', 'BUILD_CUSHION', 'CREATE_BUDGET', 'NEGATIVE_MONTHS', 'TRACK_MORE',
];
export const BANDS = ['AT_RISK', 'DEVELOPING', 'GOOD', 'EXCELLENT'];

// Grafik arka planı için bant aralıkları. Kullanıcının bandı her zaman sunucudaki "band" alanından okunur.
export const BAND_RANGES = [
    { band: 'AT_RISK', from: 0, to: 40 },
    { band: 'DEVELOPING', from: 40, to: 60 },
    { band: 'GOOD', from: 60, to: 80 },
    { band: 'EXCELLENT', from: 80, to: 100 },
];

/** Bant → CSS renk değişkeni (renk tek başına anlam taşımaz, etiket her zaman yanında). */
export const BAND_COLOR = {
    AT_RISK: { color: 'var(--danger)', soft: 'var(--danger-soft)', hex: '#dc2626' },
    DEVELOPING: { color: 'var(--warning)', soft: 'var(--warning-soft)', hex: '#f59e0b' },
    GOOD: { color: 'var(--income)', soft: 'var(--income-soft)', hex: '#10b981' },
    EXCELLENT: { color: '#047857', soft: 'rgba(4, 120, 87, 0.14)', hex: '#047857' },
};

/** Bilinmeyen kodları atar (sunucu yeni kod eklerse istemci bozulmasın). */
export const knownComponents = (list) => (list || []).filter((c) => COMPONENT_CODES.includes(c.code));
export const knownActions = (list) => (list || []).filter((a) => ACTION_CODES.includes(a.code));

/** "2026-10-01T00:00:00" → "2026-10". Saat dilimi dönüşümü yapılmaz. */
export function periodParam(period) {
    const m = /^(\d{4})-(\d{2})/.exec(String(period || ''));
    return m ? `${m[1]}-${m[2]}` : null;
}

/** "2026-10-01T00:00:00" → "Ekim" ya da "Ekim 2026". */
export function periodLabel(period, { year = false, short = false } = {}) {
    const p = periodParam(period);
    if (!p) return '';
    const [y, m] = p.split('-').map(Number);
    const text = new Date(y, m - 1, 1).toLocaleString(intlLocale(), {
        month: short ? 'short' : 'long',
        ...(year ? { year: 'numeric' } : {}),
    });
    return text.charAt(0).toLocaleUpperCase(intlLocale()) + text.slice(1);
}

/** "2026-10" ayının ilk ve son günü (YYYY-MM-DD). İşlemler sayfası filtresi için. */
export function periodRange(period) {
    const p = periodParam(period);
    if (!p) return null;
    const [y, m] = p.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    return { start: `${p}-01`, end: `${p}-${String(last).padStart(2, '0')}` };
}

const percent = (ratio) =>
    new Intl.NumberFormat(intlLocale(), { style: 'percent', maximumFractionDigits: 0 }).format(ratio ?? 0);
const oneDecimal = (n) =>
    new Intl.NumberFormat(intlLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(n ?? 0);

/** Bileşen açıklama cümlesi (bölüm 7.2). Türkçe ek uyumu için sayılar cümle sonunda/parantezde tutulur. */
export function componentDescription(t, c) {
    const key = `financialHealth.components.${c.code}`;
    if (!c.available) return t(`${key}.unavailable`);
    const d = c.detail || {};
    switch (c.code) {
        case 'SAVINGS_RATE':
            return c.rawValue < 0 ? t(`${key}.negative`) : t(`${key}.text`, { rate: percent(c.rawValue) });
        case 'BUDGET_ADHERENCE':
            return t(`${key}.text`, { count: d.budgetCount ?? 0, within: d.withinCount ?? 0 });
        case 'SAVINGS_CUSHION':
            return t(`${key}.text`, { months: oneDecimal(c.rawValue) });
        case 'CASH_FLOW':
            return t(`${key}.text`, { count: c.rawValue ?? 0 });
        case 'TRACKING': {
            const labeled = d.expenseCount ? 1 - (d.unlabeledExpenseCount || 0) / d.expenseCount : 1;
            return t(`${key}.text`, { days: d.activeDays ?? 0, labeled: percent(labeled) });
        }
        default:
            return '';
    }
}

/** Bileşenin "kullanılamaz" durumunda gösterilecek aksiyon (bölüm 7.2). */
export function unavailableAction(code) {
    if (code === 'SAVINGS_RATE' || code === 'CASH_FLOW') return 'ADD_INCOME';
    if (code === 'BUDGET_ADHERENCE') return 'CREATE_BUDGET';
    return null;
}

/** Öneri metni (bölüm 7.3). */
export function actionText(t, action, currency) {
    const p = action.params || {};
    const params = {
        count: p.count ?? 0,
        activeDays: p.activeDays ?? 0,
        targetAmount: formatMoney(p.targetAmount ?? 0, currency?.code, { decimals: 0 }),
    };
    return t(`financialHealth.actions.${action.code}.text`, params);
}

/**
 * Öneri/aksiyon butonunun yaptığı iş. vm: bileşen (router ve store için), dto: skor yanıtı.
 * Bkz. bölüm 7.3 "Aksiyon" sütunu.
 */
export function runAction(vm, code, dto, params = {}) {
    const openModal = (payload) => vm.$store.dispatch('ui/openModal', payload);
    switch (code) {
        case 'ADD_INCOME':
            return openModal({ type: 'transaction', mode: 'create', data: { transactionType: 0 } });
        case 'TRACK_MORE':
            return openModal({ type: 'transaction', mode: 'create' });
        case 'BUDGET_EXCEEDED':
            return vm.$router.push('/budgets');
        case 'CREATE_BUDGET':
            return openModal({ type: 'budget', mode: 'create' });
        case 'LABEL_TRANSACTIONS': {
            const range = periodRange(dto?.period);
            const query = { unlabeled: '1', type: '1', ...(range || {}) };
            return vm.$router.push({ path: '/transactions', query });
        }
        case 'BUILD_CUSHION':
            return openModal({
                type: 'goal',
                mode: 'create',
                data: {
                    name: vm.$t('financialHealth.actions.BUILD_CUSHION.goalName'),
                    targetAmount: params.targetAmount || null,
                    currencyId: dto?.currency?.id ?? null,
                },
            });
        case 'NEGATIVE_MONTHS': {
            // Harcama fark analizi: skorun ayı, bir önceki ayla.
            const query = { tab: 'change' };
            const period = periodParam(dto?.period);
            if (period) query.period = period;
            if (dto?.currency?.id) query.currencyId = String(dto.currency.id);
            return vm.$router.push({ path: '/reports', query });
        }
        default:
            return null;
    }
}

// Aynı oturumda aynı ay için /viewed bir kez çağrılsın.
export function shouldMarkViewed(period) {
    const key = `fh_viewed_${periodParam(period)}`;
    try {
        if (sessionStorage.getItem(key)) return false;
        sessionStorage.setItem(key, '1');
    } catch {
        // storage unavailable
    }
    return true;
}
