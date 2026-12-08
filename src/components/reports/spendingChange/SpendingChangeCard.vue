<template>
  <!-- Hata veya bu dönemde hiç gider yoksa gösterilmez; dashboard'u bozmamalı. -->
  <div v-if="visible" class="card scc">
    <div class="card-head">
      <div class="card-title">{{ $t('spendingChange.cardTitle') }}</div>
      <router-link :to="detailsLink" class="link-btn">
        {{ $t('spendingChange.details') }}
        <vue-feather type="arrow-right" size="14"></vue-feather>
      </router-link>
    </div>
    <div class="scc-body">
      <p class="scc-line">
        <template v-if="noPrevious">{{ $t('spendingChange.card.noPrevious', { amount: money(report.currentTotal) }) }}</template>
        <template v-else>
          {{ $t(`spendingChange.card.${direction}.${report.compareTo}`, { amount: money(Math.abs(report.totalDelta)) }) }}
        </template>
      </p>
      <p v-if="topIncrease" class="scc-top">
        <span class="label-dot" :style="{ background: topIncrease.label.colorCode || 'var(--text-3)' }"></span>
        {{ $t('spendingChange.card.topIncrease') }}
        <strong>{{ topIncrease.label.name }}</strong>
        <span class="bad tabular">{{ signedMoney(topIncrease.delta, code) }}</span>
      </p>
    </div>
  </div>
</template>

<script>
import spendingChangeService from '@/services/spendingChange.service';
import { defaultCurrencyId, formatMoney } from '@/utils/format';
import { changeType, isZero, signedMoney } from '@/utils/spendingChange';

export default {
  name: 'SpendingChangeCard',
  data() {
    return { report: null };
  },
  computed: {
    currencyId() {
      return defaultCurrencyId(this.$store.getters['dashboard/getCurrencies']);
    },
    code() {
      return this.report?.currency?.code;
    },
    visible() {
      return !!this.report && !isZero(this.report.currentTotal);
    },
    noPrevious() {
      return isZero(this.report?.previousTotal);
    },
    direction() {
      const d = this.report?.totalDelta;
      return isZero(d) ? 'same' : d > 0 ? 'more' : 'less';
    },
    topIncrease() {
      return (this.report?.items || []).find((i) => ['increased', 'new'].includes(changeType(i.changeType)));
    },
    detailsLink() {
      return { path: '/reports', query: { tab: 'change', currencyId: this.currencyId ? String(this.currencyId) : undefined } };
    },
  },
  watch: {
    currencyId: {
      handler() {
        this.load();
      },
      immediate: true,
    },
  },
  methods: {
    signedMoney,
    money(v) {
      return formatMoney(v, this.code);
    },
    async load() {
      if (!this.currencyId) return;
      try {
        this.report = await spendingChangeService.get({ currencyId: this.currencyId, topN: 5 });
      } catch {
        this.report = null;
      }
    },
  },
};
</script>

<style scoped>
.scc-body {
  padding: 16px 20px 18px;
}

.scc-line {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}

.scc-top {
  margin: 8px 0 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}

.bad {
  color: var(--danger);
  font-weight: 600;
}
</style>
