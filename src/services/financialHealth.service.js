import httpService from './httpClient';

// Finansal sağlık skoru (GET/POST /api/reports/financial-health). Skor ayda bir değişir; yanıtlar 1 saat
// bellekte tutulur. Bkz. api docs/financial-health-score-web-integration.md › 9.
const STALE_MS = 60 * 60 * 1000;
const cache = new Map();

function unwrap(response) {
    return response.data?.data ?? response.data?.Data ?? null;
}

const financialHealthService = {
    /** @param {string} [period] YYYY-MM; verilmezse son hesaplanan ay. */
    async get(period, { force = false } = {}) {
        const key = period || 'latest';
        const hit = cache.get(key);
        if (!force && hit && Date.now() - hit.at < STALE_MS) return hit.data;
        const response = await httpService.get('/reports/financial-health', { params: period ? { period } : {} });
        const data = unwrap(response);
        cache.set(key, { at: Date.now(), data });
        return data;
    },

    /** Son skoru görüldü işaretler. Hata kullanıcıya gösterilmez (metrik). */
    async markViewed() {
        try {
            await httpService.post('/reports/financial-health/viewed');
        } catch {
            // ignore
        }
    },

    clearCache() {
        cache.clear();
    },
};

export default financialHealthService;
