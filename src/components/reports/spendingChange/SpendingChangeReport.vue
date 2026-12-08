<template>
  <div class="sc stack">
    <!-- Kontroller -->
    <div class="sc-controls">
      <select class="select sm sc-period" :value="selectedPeriod" :aria-label="$t('spendingChange.periodSelect')" @change="selectPeriod($event.target.value)">
        <option v-for="o in periodOptions" :key="o.value" :value="o.value">{{ o.text }}</option>
      </select>
      <select class="select sm sc-compare" :value="compareTo" :aria-label="$t('spendingChange.compareSelect')" @change="setQuery({ compareTo: $event.target.value === 'previousPeriod' ? undefined : $event.target.value })">
        <option v-for="c in compareOptions" :key="c" :value="c">{{ $t(`spendingChange.compare.${c}`) }}</option>
      </select>
      <div class="sc-currency">
        <currency-select :model-value="currencyId" small @update:model-value="setQuery({ currencyId: $event ? String($event) : undefined })" />
      </div>
    </div>
    <p v-if="compareTo === 'threeMonthAverage'" class="sc-hint">{{ $t('spendingChange.averageHint') }}</p>

    <div v-if="loading && !report" class="card loading-box"><span class="spinner lg"></span></div>

    <empty-state v-else-if="loadError" icon="alert-triangle" :title="$t('spendingChange.loadError')">
      <button type="button" class="btn btn-secondary btn-sm" @click="load(true)">{{ $t('spendingChange.retry') }}</button>
    </empty-state>

    <template v-else-if="report">
      <!-- Başlık -->
      <div class="card sc-hero" :class="{ 'is-loading': loading }">
        <template v-if="bothEmpty">
          <p class="sc-context">{{ contextText }}</p>
          <p class="sc-headline sm">{{ $t('spendingChange.headline.empty') }}</p>
        </template>
        <template v-else-if="noPrevious">
          <p class="sc-context">{{ contextText }}</p>
          <p class="sc-headline sm">{{ $t('spendingChange.headline.noPrevious', { amount: money(report.currentTotal) }) }}</p>
        </template>
        <template v-else>
          <p class="sc-context">{{ contextText }}</p>
          <p class="sc-headline">
            <span :class="headlineTone">{{ headlineText }}</span>
            <span v-if="report.totalDeltaPercent != null && !isZero(report.totalDelta)" class="sc-headline-pct" :class="headlineTone">
              ({{ signedPercent(report.totalDeltaPercent) }})
            </span>
          </p>
          <p class="sc-totals tabular">
            <span class="muted">{{ comparisonText }}</span> {{ money(report.previousTotal) }}
            <vue-feather type="arrow-right" size="14"></vue-feather>
            <span class="muted">{{ currentText }}</span> <strong>{{ money(report.currentTotal) }}</strong>
          </p>
        </template>
      </div>

      <!-- Şelale -->
      <div v-if="showChart" class="card" :class="{ 'is-loading': loading }">
        <div class="card-head">
          <div class="card-title">{{ $t('spendingChange.chartTitle') }}</div>
        </div>
        <div class="sc-chart-wrap">
          <canvas ref="chart" role="img" :aria-label="$t('spendingChange.chartTitle')"></canvas>
        </div>
      </div>

      <!-- Liste -->
      <div v-if="!bothEmpty" class="card" :class="{ 'is-loading': loading }">
        <div class="card-head">
          <div class="card-title">{{ $t('spendingChange.listTitle') }}</div>
        </div>
        <ul class="sc-list">
          <li v-for="item in items" :key="item.label.id" class="sc-row-wrap">
            <div class="sc-row" :class="{ deleted: item.label.isDeleted }">
              <component
                :is="item.label.isDeleted ? 'span' : 'router-link'"
                :to="item.label.isDeleted ? undefined : txLink({ labelId: item.label.id })"
                class="sc-main"
              >
                <span class="label-dot" :style="{ background: item.label.colorCode || 'var(--text-3)' }"></span>
                <span class="sc-name truncate">
                  {{ item.label.name }}<span v-if="item.label.isDeleted" class="sc-deleted"> {{ $t('spendingChange.deleted') }}</span>
                </span>
                <span class="sc-amounts tabular muted">
                  {{ item.type === 'new' ? '—' : money(item.previousAmount) }}
                  <vue-feather type="arrow-right" size="12"></vue-feather>
                  {{ item.type === 'gone' ? '—' : money(item.currentAmount) }}
                </span>
                <span class="sc-delta tabular" :class="tone(item.delta)">{{ signedMoney(item.delta, code) }}</span>
                <span class="sc-badge-cell">
                  <span v-if="item.type === 'new'" class="sc-badge new">{{ $t('spendingChange.badge.new') }}</span>
                  <span v-else-if="item.type === 'gone'" class="sc-badge gone">{{ $t('spendingChange.badge.gone') }}</span>
                  <span v-else-if="item.deltaPercent != null" class="sc-pct tabular" :class="tone(item.delta)">{{ signedPercent(item.deltaPercent) }}</span>
                </span>
              </component>
              <button
                v-if="driversOf(item.label.id).length"
                type="button"
                class="sc-toggle"
                :aria-expanded="expanded === item.label.id"
                :aria-label="$t('spendingChange.showDrivers')"
                @click="expanded = expanded === item.label.id ? null : item.label.id"
              >
                <vue-feather :type="expanded === item.label.id ? 'chevron-up' : 'chevron-down'" size="16"></vue-feather>
              </button>
              <span v-else class="sc-toggle-space"></span>
            </div>
            <div v-if="expanded === item.label.id" class="sc-drivers">
              <div class="sc-drivers-title">{{ $t('spendingChange.driversTitle') }}</div>
              <button v-for="tx in driversOf(item.label.id)" :key="tx.id" type="button" class="sc-driver" @click="openTransaction(tx.id)">
                <span class="sc-driver-date muted">{{ shortDate(tx.transactionDate) }}</span>
                <span class="sc-driver-name truncate">{{ tx.name }}</span>
                <span class="tabular">{{ money(tx.amount) }}</span>
              </button>
            </div>
          </li>
          <li v-if="report.otherLabels" class="sc-row-wrap">
            <div class="sc-row other">
              <span class="sc-main">
                <span class="label-dot" style="background: var(--border-strong, #cbd5e1)"></span>
                <span class="sc-name">{{ $t('spendingChange.otherLabels', { n: report.otherLabels.count }) }}</span>
                <span class="sc-amounts tabular muted">
                  {{ money(report.otherLabels.previousAmount) }}
                  <vue-feather type="arrow-right" size="12"></vue-feather>
                  {{ money(report.otherLabels.currentAmount) }}
                </span>
                <span class="sc-delta tabular" :class="tone(report.otherLabels.delta)">{{ signedMoney(report.otherLabels.delta, code) }}</span>
                <span class="sc-badge-cell"></span>
              </span>
              <span class="sc-toggle-space"></span>
            </div>
          </li>
          <li v-if="!isZero(report.multiLabelAdjustment)" class="sc-row-wrap">
            <div class="sc-row other">
              <span class="sc-main">
                <span class="label-dot sc-multi-dot"></span>
                <span class="sc-name">
                  {{ $t('spendingChange.multiLabel') }}
                </span>
                <span class="sc-amounts"></span>
                <span class="sc-delta tabular" :class="tone(report.multiLabelAdjustment)">{{ signedMoney(report.multiLabelAdjustment, code) }}</span>
                <span class="sc-badge-cell"></span>
              </span>
              <span class="sc-toggle-space"></span>
            </div>
            <p class="sc-multi-note">{{ $t('spendingChange.multiLabelInfo') }}</p>
          </li>
        </ul>
      </div>

      <!-- Alt bilgiler -->
      <div class="sc-foot">
        <p class="sc-income tabular" :class="{ faded: report.isPartial }">
          <span class="nowrap">{{ $t('spendingChange.income') }}: {{ money(report.income.currentAmount) }}</span>
          <span class="nowrap">({{ isZero(report.income.delta) ? $t('spendingChange.unchanged') : signedMoney(report.income.delta, code) }})</span>
          ·
          <span class="nowrap">{{ $t('spendingChange.net') }}: {{ money(report.net.currentAmount) }}</span>
          <span class="nowrap">({{ isZero(report.net.delta) ? $t('spendingChange.unchanged') : signedMoney(report.net.delta, code) }})</span>
        </p>
        <p v-if="report.isPartial" class="sc-hint">{{ $t('spendingChange.partialNetHint') }}</p>
        <p v-if="report.unlabeledExpenseCount > 0" class="sc-unlabeled">
          <vue-feather type="tag" size="14"></vue-feather>
          {{ $t('spendingChange.unlabeled', { n: report.unlabeledExpenseCount }, report.unlabeledExpenseCount) }}
          <router-link :to="txLink({ unlabeled: true })" class="link-btn">{{ $t('spendingChange.labelThem') }}</router-link>
        </p>
      </div>
    </template>
  </div>
</template>

<script>
import { Chart } from 'chart.js/auto';
import EmptyState from '@/components/ui/EmptyState.vue';
import CurrencySelect from '@/components/ui/CurrencySelect.vue';
import spendingChangeService from '@/services/spendingChange.service';
import budgetService from '@/services/budget.service';
import transactionService from '@/services/transaction.service';
import { defaultCurrencyId, formatMoney, formatDate } from '@/utils/format';
import { themeColors, baseTooltip } from '@/utils/chart';
import {
  COMPARE_OPTIONS, changeType, isZero, signedMoney, signedPercent, toWaterfall, transactionsLink,
  currentLabel, comparisonLabel, monthName, monthParam, rangeLabel, dayParam,
} from '@/utils/spendingChange';

const NARROW = '(max-width: 479px)';
const MOBILE = '(max-width: 599px)';

// Çubukların üstüne işaretli tutarı, eksen etiketlerinin altına etiket rengini çizer.
const waterfallDecor = {
  id: 'scWaterfallDecor',
  afterDatasetsDraw(chart, _args, opts) {
    const { ctx, chartArea } = chart;
    const meta = chart.getDatasetMeta(0);
    const bars = opts.bars || [];
    ctx.save();
    ctx.font = `600 11px ${opts.font}`;
    ctx.textAlign = 'center';
    meta.data.forEach((el, i) => {
      const bar = bars[i];
      if (!bar) return;
      const top = Math.min(el.y, el.base);
      ctx.fillStyle = bar.kind === 'total' ? opts.text : bar.kind === 'up' ? opts.up : opts.down;
      ctx.textBaseline = 'bottom';
      ctx.fillText(bar.text, el.x, top - 4);
      if (bar.color) {
        ctx.beginPath();
        ctx.fillStyle = bar.color;
        ctx.arc(el.x, chartArea.bottom + 8, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  },
};

export default {
  name: 'SpendingChangeReport',
  components: { EmptyState, CurrencySelect },
  data() {
    return {
      report: null,
      loading: false,
      loadError: false,
      requestId: 0,
      expanded: null,
      periodStartDay: 1,
      startDayCurrency: null,
      narrow: false,
      mobile: false,
      chart: null,
    };
  },
  computed: {
    compareOptions: () => COMPARE_OPTIONS,
    currencies() {
      return this.$store.getters['dashboard/getCurrencies'] || [];
    },
    currencyId() {
      const q = Number(this.$route.query.currencyId);
      if (q > 0) return q;
      return defaultCurrencyId(this.currencies);
    },
    compareTo() {
      const c = String(this.$route.query.compareTo || '');
      return COMPARE_OPTIONS.includes(c) ? c : 'previousPeriod';
    },
    periodValue() {
      const p = String(this.$route.query.period || '');
      return /^\d{4}-(0[1-9]|1[0-2])$/.test(p) ? p : '';
    },
    // Son 12 dönem; ilki "bu dönem" (parametresiz istek).
    periodOptions() {
      const d = this.periodStartDay;
      const today = new Date();
      const start = new Date(today.getFullYear(), today.getMonth() - (today.getDate() < d ? 1 : 0), d);
      return Array.from({ length: 12 }, (_, i) => {
        const s = new Date(start.getFullYear(), start.getMonth() - i, d);
        const e = new Date(s.getFullYear(), s.getMonth() + 1, d - 1);
        const text = d === 1
          ? monthName(s, { year: true })
          : rangeLabel({ startDate: dayParam(s), endDate: dayParam(e) }, { refYear: today.getFullYear() });
        return { value: monthParam(s), text: i === 0 ? `${text} · ${this.$t('spendingChange.thisPeriod')}` : text };
      });
    },
    // İlk seçenek bu dönem; parametresiz istekle aynı (URL'de period olmaz).
    selectedPeriod() {
      return this.periodValue || this.periodOptions[0]?.value;
    },
    params() {
      if (!this.currencyId) return null;
      return {
        currencyId: this.currencyId,
        period: this.periodValue || undefined,
        periodStartDay: this.periodStartDay !== 1 ? this.periodStartDay : undefined,
        compareTo: this.compareTo !== 'previousPeriod' ? this.compareTo : undefined,
        topN: this.mobile ? 5 : 8,
      };
    },
    code() {
      return this.report?.currency?.code;
    },
    items() {
      return (this.report?.items || []).map((i) => ({ ...i, type: changeType(i.changeType) }));
    },
    bothEmpty() {
      return this.report && isZero(this.report.previousTotal) && isZero(this.report.currentTotal) && !this.items.length;
    },
    noPrevious() {
      return this.report && !this.bothEmpty && isZero(this.report.previousTotal);
    },
    showChart() {
      return this.report && !this.bothEmpty && !this.noPrevious && !this.narrow;
    },
    currentText() {
      return currentLabel(this.report);
    },
    comparisonText() {
      return comparisonLabel(this.$t, this.report);
    },
    contextText() {
      const r = this.report;
      if (!r) return '';
      const kind = r.isPartial ? 'partial' : 'full';
      return this.$t(`spendingChange.context.${kind}.${r.compareTo}`, { current: this.currentText, comparison: this.comparisonText });
    },
    headlineTone() {
      const d = this.report?.totalDelta;
      return isZero(d) ? '' : d > 0 ? 'bad' : 'good';
    },
    headlineText() {
      const d = Number(this.report?.totalDelta) || 0;
      if (isZero(d)) return this.$t('spendingChange.headline.same');
      const amount = formatMoney(Math.abs(d), this.code);
      return this.$t(d > 0 ? 'spendingChange.headline.more' : 'spendingChange.headline.less', { amount });
    },
    theme() {
      return this.$store.state.ui.theme;
    },
  },
  watch: {
    params: {
      handler(next, prev) {
        if (JSON.stringify(next) !== JSON.stringify(prev)) this.load();
      },
      deep: true,
    },
    currencyId: {
      handler() {
        this.loadStartDay();
      },
      immediate: true,
    },
    theme() {
      this.$nextTick(() => this.renderChart());
    },
    '$i18n.locale'() {
      this.$nextTick(() => this.renderChart());
    },
  },
  mounted() {
    if (!this.currencies.length) this.$store.dispatch('dashboard/loadCurrencies').catch(() => {});
    this.mqNarrow = window.matchMedia(NARROW);
    this.mqMobile = window.matchMedia(MOBILE);
    this.onMedia = () => {
      this.narrow = this.mqNarrow.matches;
      this.mobile = this.mqMobile.matches;
      this.$nextTick(() => this.renderChart());
    };
    this.onMedia();
    this.mqNarrow.addEventListener('change', this.onMedia);
    this.mqMobile.addEventListener('change', this.onMedia);
    this.load();
  },
  beforeUnmount() {
    this.isUnmounted = true;
    this.mqNarrow?.removeEventListener('change', this.onMedia);
    this.mqMobile?.removeEventListener('change', this.onMedia);
    this.destroyChart();
  },
  methods: {
    isZero,
    signedMoney,
    signedPercent,
    money(v) {
      return formatMoney(v, this.code);
    },
    tone(delta) {
      return isZero(delta) ? '' : delta > 0 ? 'bad' : 'good';
    },
    shortDate(d) {
      return formatDate(d, 'D MMM');
    },
    txLink(opts) {
      return transactionsLink(this.report, opts);
    },
    driversOf(labelId) {
      return (this.report?.drivers || []).find((d) => d.labelId === labelId)?.transactions || [];
    },
    selectPeriod(value) {
      this.setQuery({ period: value && value !== this.periodOptions[0]?.value ? value : undefined });
    },
    setQuery(patch) {
      const query = { ...this.$route.query, ...patch };
      Object.keys(query).forEach((k) => query[k] === undefined && delete query[k]);
      this.$router.replace({ query });
    },
    // Genel bütçe varsa analiz onun dönemiyle yapılır (bölüm 4).
    async loadStartDay() {
      const currencyId = this.currencyId;
      if (!currencyId || this.startDayCurrency === currencyId) return;
      this.startDayCurrency = currencyId;
      try {
        const budgets = await budgetService.list(currencyId);
        const list = Array.isArray(budgets) ? budgets : budgets?.items || [];
        const general = list.find((b) => b.userLabelId == null && (b.currency?.id ?? b.currencyId) === currencyId);
        if (this.currencyId === currencyId) this.periodStartDay = general?.periodStartDay || 1;
      } catch {
        // bütçe okunamazsa takvim ayı
      }
    },
    async load(force = false) {
      const params = this.params;
      if (!params) return;
      const id = ++this.requestId;
      this.loading = true;
      this.loadError = false;
      try {
        const report = await spendingChangeService.get(params, { force });
        if (id !== this.requestId) return;
        this.report = report;
        this.expanded = null;
        await this.$nextTick();
        this.renderChart();
      } catch (err) {
        if (id !== this.requestId) return;
        const status = err?.response?.status;
        if (status === 400 && (this.periodValue || this.$route.query.compareTo)) {
          // Geliştirici hatası ya da eski bağlantı: varsayılanlarla tekrar dene.
          this.setQuery({ period: undefined, compareTo: undefined });
          return;
        }
        if (status === 404 && this.$route.query.currencyId) {
          this.$store.dispatch('dashboard/loadCurrencies', { force: true }).catch(() => {});
          this.setQuery({ currencyId: undefined });
          return;
        }
        this.loadError = true;
      } finally {
        if (id === this.requestId) this.loading = false;
      }
    },
    async openTransaction(id) {
      try {
        const response = await transactionService.getTransaction(id);
        const tx = response.data?.data ?? response.data;
        if (tx) this.$store.dispatch('ui/openModal', { type: 'transaction', mode: 'edit', data: tx });
      } catch {
        this.$toast?.error?.(this.$t('spendingChange.loadError'));
      }
    },
    destroyChart() {
      if (this.chart) {
        this.chart.destroy();
        this.chart = null;
      }
    },
    // Aynı karede gelen birden çok çizim isteği (yükleme, tema, dil, ekran genişliği) tek çizime iner.
    renderChart() {
      if (this.renderQueued) return;
      this.renderQueued = true;
      requestAnimationFrame(() => {
        this.renderQueued = false;
        if (!this.isUnmounted) this.drawChart();
      });
    },
    drawChart() {
      this.destroyChart();
      const canvas = this.$refs.chart;
      if (!canvas || !this.showChart) return;
      const r = this.report;
      const { bars, level } = toWaterfall(this.$t, r);
      if (Math.abs(level - r.currentTotal) >= 0.01) {
        // eslint-disable-next-line no-console
        console.error('spending-change: köprü kapanmadı', { level, currentTotal: r.currentTotal });
      }

      const colors = themeColors();
      const css = getComputedStyle(document.documentElement);
      const v = (name, fb) => (css.getPropertyValue(name) || '').trim() || fb;
      const up = v('--danger', '#dc2626');
      const down = v('--income', '#10b981');
      const total = v('--text-3', '#94a3b8');
      const code = this.code;
      const fill = (b) => (b.kind === 'total' ? total : b.kind === 'up' ? up : down);
      const decorated = bars.map((b) => ({
        ...b,
        text: b.kind === 'total' ? formatMoney(b.end, code, { compact: true }) : signedMoney(b.delta, code, { compact: true }),
      }));

      // Farklar toplamların yanında çok ince kalmasın diye eksen, fark çubuklarının çevresinden başlar
      // (toplam çubukları kesik görünür; üstlerindeki etiket gerçek tutarı gösterir).
      const steps = bars.filter((b) => b.kind !== 'total');
      const lows = steps.flatMap((b) => [b.start, b.end]);
      const highs = [...lows, ...bars.map((b) => b.end)];
      const minLevel = Math.min(...lows);
      const span = Math.max(...highs) - minLevel;
      const magnitude = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(span, 1))));
      let yMin = Math.floor((minLevel - span * 0.6) / magnitude) * magnitude;
      if (!steps.length || yMin <= 0 || Math.min(...bars.map((b) => Math.min(b.start, b.end))) < 0) yMin = 0;

      this.chart = new Chart(canvas, {
        type: 'bar',
        plugins: [waterfallDecor],
        data: {
          labels: bars.map((b) => b.label),
          datasets: [
            {
              data: bars.map((b) => [b.start, b.end]),
              backgroundColor: bars.map((b) => (b.multi ? fill(b) + '40' : b.kind === 'total' ? fill(b) + 'b3' : fill(b))),
              borderColor: bars.map((b) => fill(b)),
              borderWidth: bars.map((b) => (b.multi ? 1.5 : 0)),
              borderDash: [4, 3],
              borderRadius: 4,
              borderSkipped: false,
              maxBarThickness: 44,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          // Parametreler art arda değişince grafik hızla yeniden kurulur; animasyon yok edilmiş grafiğe çizmesin.
          animation: false,
          layout: { padding: { top: 22 } },
          plugins: {
            legend: { display: false },
            scWaterfallDecor: { bars: decorated, font: colors.font, text: colors.text2, up, down },
            tooltip: {
              ...baseTooltip(colors),
              callbacks: {
                label: (ctx) => {
                  const b = bars[ctx.dataIndex];
                  return b.kind === 'total' ? formatMoney(b.end, code) : signedMoney(b.delta, code);
                },
                afterLabel: (ctx) => (bars[ctx.dataIndex].multi ? this.$t('spendingChange.multiLabelShort') : ''),
              },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: {
                color: colors.text3,
                font: { family: colors.font, size: 11 },
                padding: 14,
                maxRotation: 45,
                autoSkip: false,
                callback(value) {
                  const label = this.getLabelForValue(value);
                  return label.length > 14 ? `${label.slice(0, 13)}…` : label;
                },
              },
            },
            y: {
              min: yMin || undefined,
              beginAtZero: yMin === 0,
              ticks: { color: colors.text3, font: { family: colors.font }, callback: (val) => formatMoney(val, code, { compact: true }) },
              grid: { color: colors.border },
            },
          },
        },
      });
    },
  },
};
</script>

<style scoped>
.sc {
  max-width: 920px;
}

.sc-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.sc-controls .select {
  width: auto;
  min-width: 170px;
}

.sc-currency {
  width: 140px;
}

.sc-hint {
  margin: -4px 0 0;
  font-size: 12.5px;
  color: var(--text-3);
}

.sc-hero {
  padding: 20px;
}

.sc-context {
  margin: 0 0 6px;
  font-size: 13px;
  color: var(--text-2);
}

.sc-headline {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.25;
  color: var(--text);
}

.sc-headline.sm {
  font-size: 18px;
  font-weight: 600;
}

.sc-headline-pct {
  font-size: 18px;
  font-weight: 600;
}

.sc-totals {
  margin: 10px 0 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13.5px;
  color: var(--text-2);
}

.bad {
  color: var(--danger);
}

.good {
  color: var(--income);
}

.muted {
  color: var(--text-3);
}

.sc-chart-wrap {
  height: 300px;
  padding: 14px 16px 12px;
}

.sc-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sc-row-wrap + .sc-row-wrap {
  border-top: 1px solid var(--border);
}

.sc-row {
  display: flex;
  align-items: center;
  padding: 4px 12px 4px 0;
}

.sc-main {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto 104px 72px;
  align-items: center;
  gap: 12px;
  padding: 10px 8px 10px 20px;
  color: var(--text);
  text-decoration: none;
  border-radius: 8px;
}

a.sc-main:hover {
  background: var(--surface-2, rgba(15, 23, 42, 0.03));
}

.sc-name {
  font-weight: 500;
  font-size: 14px;
}

.sc-row.deleted .sc-name {
  color: var(--text-3);
}

.sc-deleted {
  margin-left: 4px;
  font-weight: 400;
  font-size: 12.5px;
}

.sc-amounts {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  white-space: nowrap;
}

.sc-delta {
  text-align: right;
  font-weight: 600;
  font-size: 14px;
  white-space: nowrap;
}

.sc-badge-cell {
  text-align: right;
}

.sc-pct {
  font-size: 12.5px;
}

.sc-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.sc-badge.new {
  color: var(--danger);
  background: var(--danger-soft);
}

.sc-badge.gone {
  color: var(--income);
  background: var(--income-soft);
}

.sc-toggle,
.sc-toggle-space {
  width: 32px;
  height: 32px;
  flex: none;
}

.sc-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: transparent;
  color: var(--text-3);
  border-radius: 8px;
  cursor: pointer;
}

.sc-toggle:hover {
  background: var(--surface-2, rgba(15, 23, 42, 0.05));
  color: var(--text);
}

.sc-drivers {
  padding: 0 52px 12px 42px;
}

.sc-drivers-title {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.sc-driver {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) auto;
  gap: 10px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  background: transparent;
  text-align: left;
  font: inherit;
  font-size: 13px;
  color: var(--text);
  border-radius: 6px;
  cursor: pointer;
}

.sc-driver:hover {
  background: var(--surface-2, rgba(15, 23, 42, 0.04));
}

.sc-multi-dot {
  background: transparent;
  border: 1.5px dashed var(--text-3);
}

.sc-multi-note {
  margin: -4px 0 0;
  padding: 0 52px 12px 42px;
  font-size: 12px;
  color: var(--text-3);
}

.sc-foot {
  font-size: 13px;
  color: var(--text-2);
}

.sc-foot p {
  margin: 0 0 6px;
}

.nowrap {
  white-space: nowrap;
}

.sc-income.faded {
  opacity: 0.6;
}

.sc-unlabeled {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.is-loading {
  opacity: 0.6;
  transition: opacity 0.2s;
}

@media (max-width: 599px) {
  .sc-controls .sc-period {
    flex: 1 1 100%;
  }

  .sc-controls .sc-compare {
    flex: 1;
    min-width: 0;
  }

  .sc-currency {
    width: 120px;
  }

  .sc-headline {
    font-size: 20px;
  }

  .sc-main {
    grid-template-columns: 10px minmax(0, 1fr) auto;
    grid-template-areas:
      'dot name delta'
      '. amounts badge';
    row-gap: 2px;
    padding-left: 14px;
  }

  .sc-main > .label-dot { grid-area: dot; }
  .sc-main > .sc-name { grid-area: name; }
  .sc-main > .sc-delta { grid-area: delta; }
  .sc-main > .sc-amounts { grid-area: amounts; }
  .sc-main > .sc-badge-cell { grid-area: badge; }

  .sc-drivers,
  .sc-multi-note {
    padding-left: 36px;
    padding-right: 16px;
  }
}
</style>
