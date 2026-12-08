import { wrappedForceYear } from '@/constants/config';
import { intlLocale } from '@/utils/format';

export const WRAPPED_FIRST_YEAR = 2026;

// İstemcinin çizebildiği kart tipleri. Bilinmeyen tipler sessizce atlanır (backend geriye uyumlu kart ekleyebilir).
export const WRAPPED_CARD_TYPES = [
    'Summary', 'TopLabel', 'TopLabels', 'PeakMonth', 'LowestMonth', 'BiggestExpense', 'FavoritePlace',
    'SpendingHabit', 'Consistency', 'Goals', 'BudgetDiscipline', 'Subscriptions', 'Persona',
];

// Kart arka planları (tipe göre). Persona kartı persona rengini kullanır.
export const CARD_GRADIENTS = {
    Summary: ['#059669', '#0f766e'],
    TopLabel: ['#7c3aed', '#4f46e5'],
    TopLabels: ['#4f46e5', '#2563eb'],
    PeakMonth: ['#e11d48', '#9f1239'],
    LowestMonth: ['#0891b2', '#0e7490'],
    BiggestExpense: ['#ea580c', '#c2410c'],
    FavoritePlace: ['#db2777', '#9d174d'],
    SpendingHabit: ['#2563eb', '#1e40af'],
    Consistency: ['#d97706', '#92400e'],
    Goals: ['#4f46e5', '#6d28d9'],
    BudgetDiscipline: ['#0d9488', '#115e59'],
    Subscriptions: ['#475569', '#1e293b'],
};

export const PERSONAS = ['SAVER', 'GOAL_HUNTER', 'DISCIPLINED', 'FOODIE', 'TRAVELER', 'BUDGET_KEEPER', 'BALANCED'];

// Persona görsel kimliği (tasarım ekibinden gelene kadar geçici): feather ikonu + iki renkli gradient.
export const PERSONA_STYLE = {
    SAVER: { icon: 'shield', from: '#059669', to: '#0f766e' },
    GOAL_HUNTER: { icon: 'target', from: '#4f46e5', to: '#7c3aed' },
    DISCIPLINED: { icon: 'zap', from: '#d97706', to: '#b45309' },
    FOODIE: { icon: 'coffee', from: '#e11d48', to: '#be185d' },
    TRAVELER: { icon: 'map', from: '#2563eb', to: '#0891b2' },
    BUDGET_KEEPER: { icon: 'sliders', from: '#0d9488', to: '#2563eb' },
    BALANCED: { icon: 'feather', from: '#475569', to: '#334155' },
};

/** Bilinmeyen persona kodu BALANCED gösterilir. */
export function normalizePersona(code) {
    return PERSONAS.includes(code) ? code : 'BALANCED';
}

/** Gösterilecek özet yılı: geçen yıl (iç testte VUE_APP_WRAPPED_FORCE_YEAR). İlk yıldan önce null. */
export function wrappedYear(now = new Date()) {
    const year = wrappedForceYear || now.getFullYear() - 1;
    return year >= WRAPPED_FIRST_YEAR ? year : null;
}

/** Ana sayfa banner'ı sadece Ocak'ta (iç testte her zaman) gösterilir. */
export function isWrappedSeason(now = new Date()) {
    return Boolean(wrappedForceYear) || now.getMonth() === 0;
}

/** Oran (0-1) → yüzde; TR'de % önde: "%32", EN: "32%". */
export function formatPercent(ratio) {
    if (ratio == null || Number.isNaN(Number(ratio))) return '—';
    return new Intl.NumberFormat(intlLocale(), { style: 'percent', maximumFractionDigits: 0 }).format(ratio);
}

/** 1-12 → lokal ay adı. */
export function monthName(month) {
    return new Date(2000, month - 1, 1).toLocaleString(intlLocale(), { month: 'long' });
}

/** ISO gün (1 = Pazartesi, 7 = Pazar) → lokal gün adı. 3 Ocak 2000 bir Pazartesi'dir. */
export function dayName(isoDay) {
    return new Date(2000, 0, 2 + isoDay).toLocaleString(intlLocale(), { weekday: 'long' });
}

/** "YYYY-MM-DD" → "14 Mart"; saat dilimi dönüşümü yapılmaz, string'den parçalanır. */
export function formatDateOnly(value) {
    const [y, m, d] = String(value || '').split('-').map(Number);
    if (!y || !m || !d) return '';
    return new Date(y, m - 1, d).toLocaleString(intlLocale(), { day: 'numeric', month: 'long' });
}

/** Sayı, ondalıksız ve binlik ayraçlı. */
export function formatCount(value) {
    return new Intl.NumberFormat(intlLocale()).format(value ?? 0);
}

/** Küçük harfli işlem adının ilk harfini büyütür ("migros" → "Migros"). */
export function capitalize(text) {
    const s = String(text || '');
    return s ? s.charAt(0).toLocaleUpperCase(intlLocale()) + s.slice(1) : s;
}

const viewedKey = (year) => `wrapped_viewed_${year}`;

/** Banner, özet bir kez açıldıktan sonra küçülür (cihaz bazında). */
export function isWrappedViewedLocally(year) {
    return localStorage.getItem(viewedKey(year)) === '1';
}

export function markWrappedViewedLocally(year) {
    localStorage.setItem(viewedKey(year), '1');
}
