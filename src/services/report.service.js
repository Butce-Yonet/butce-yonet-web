import httpService from "./httpClient";

class ReportService{
    async getCategorizedTransactionReport(params){
        return await httpService.get('/reports/transactions/categorized', { params });
    }

    async getNonCategorizedTransactionReport(params){
        return await httpService.get('/reports/transactions/noncategorized', { params });
    }

    async getPeriodSummary(params){
        return await httpService.get('/reports/period-summary', { params });
    }

    async getCategorySpending(params){
        return await httpService.get('/reports/category-spending', { params });
    }

    // Raporları işlemlerden yeniden hesaplar (günde bir kez). Bkz. api docs/report-consistency-check-web-integration.md › 3.
    async recalculate(){
        return await httpService.post('/reports/recalculate');
    }
}

export default new ReportService();