import axios from 'axios';
import httpService from './httpClient';
import { apiUrl } from '@/constants/config';

// Wrapped (yıllık özet) API'si: /api/wrapped. Yanıt zarfı açılıp sadece data döner; hata durumunda
// axios hatası olduğu gibi fırlatılır (status için error.response?.status).
// Durum HTTP koduyla değil `status` alanıyla gelir: ready | notEligible | notReady.

const unwrap = (response) => response.data?.data ?? response.data?.Data;

const wrappedService = {
    get(year) {
        return httpService.get(`/wrapped/${year}`).then(unwrap);
    },
    markViewed(year) {
        return httpService.post(`/wrapped/${year}/viewed`).then(unwrap);
    },
    share(year) {
        return httpService.post(`/wrapped/${year}/share`).then(unwrap);
    },
    // Public paylaşım sayfası oturumsuz açılır: yetki başlığı ve token yenileme akışı olmayan düz istek.
    getShared(token) {
        return axios.get(`${apiUrl}/wrapped/shared/${encodeURIComponent(token)}`, { timeout: 30000 }).then(unwrap);
    },
};

export default wrappedService;
