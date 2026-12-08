import httpService from './httpClient';

// Harcama fark analizi (GET /api/reports/spending-change). Sunucu 15 dk cache'liyor; istemci yanıtları
// parametre setine göre 5 dk bellekte tutar. Bkz. api docs/spending-change-analysis-web-integration.md › 9.
const STALE_MS = 5 * 60 * 1000;
const cache = new Map();

function unwrap(response) {
    return response.data?.data ?? response.data?.Data ?? null;
}

const spendingChangeService = {
    /**
     * @param {{ currencyId: number, period?: string, periodStartDay?: number, compareTo?: string, topN?: number }} params
     */
    async get(params, { force = false } = {}) {
        const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== ''));
        const key = JSON.stringify(clean);
        const hit = cache.get(key);
        if (!force && hit && Date.now() - hit.at < STALE_MS) return hit.data;
        const response = await httpService.get('/reports/spending-change', { params: clean });
        const data = unwrap(response);
        cache.set(key, { at: Date.now(), data });
        return data;
    },

    clearCache() {
        cache.clear();
    },
};

export default spendingChangeService;
