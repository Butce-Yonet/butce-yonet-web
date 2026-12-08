<template>
  <div class="page fh-page">
    <div v-if="loading && !dto" class="loading-box"><span class="spinner lg"></span></div>

    <empty-state v-else-if="loadError" icon="alert-triangle" :title="$t('financialHealth.loadError')">
      <button type="button" class="btn btn-secondary btn-sm" @click="load(true)">{{ $t('financialHealth.retry') }}</button>
    </empty-state>

    <empty-state
      v-else-if="dto && dto.status === 'notAvailable'"
      icon="activity"
      :title="$t('financialHealth.notAvailable.title')"
      :text="$t('financialHealth.notAvailable.text')"
    />

    <div v-else-if="dto" class="stack">
      <!-- 1. Başlık -->
      <div class="card fh-hero">
        <div class="fh-hero-top">
          <div>
            <div class="fh-eyebrow">{{ $t('financialHealth.title') }}</div>
            <h2 class="fh-heading">{{ $t('financialHealth.pageTitle', { period: periodLabel(dto.period, { year: true }) }) }}</h2>
          </div>
          <select
            v-if="periodOptions.length > 1"
            class="select sm fh-select"
            :value="currentPeriod"
            :aria-label="$t('financialHealth.monthSelect')"
            @change="selectPeriod($event.target.value)"
          >
            <option v-for="o in periodOptions" :key="o.value" :value="o.value">{{ o.text }}</option>
          </select>
        </div>

        <div v-if="dto.status === 'scored'" class="fh-score-row">
          <span class="fh-score tabular" :style="{ color: bandStyle.color }">{{ dto.score }}</span>
          <div class="fh-meta">
            <span class="fh-band" :style="{ color: bandStyle.color, background: bandStyle.soft }">
              {{ $t(`financialHealth.bands.${dto.band}`) }}
            </span>
            <score-change :change="dto.scoreChange" :first="dto.previousScore == null" />
          </div>
        </div>
        <p v-else class="fh-insufficient">{{ $t('financialHealth.insufficient') }}</p>
        <p v-if="moverText" class="fh-mover">{{ moverText }}</p>
      </div>

      <!-- 2. Geçmiş -->
      <div class="card">
        <div class="card-head">
          <div class="card-title">{{ $t('financialHealth.historyTitle') }}</div>
        </div>
        <div v-if="scoredHistoryCount > 1" class="fh-chart-wrap">
          <canvas ref="chart"></canvas>
        </div>
        <p v-else class="fh-note">{{ $t('financialHealth.historySingle') }}</p>
      </div>

      <!-- 3. Bileşenler -->
      <div class="card">
        <div class="card-head">
          <div class="card-title">{{ $t('financialHealth.componentsTitle') }}</div>
        </div>
        <ul class="fh-components">
          <li v-for="c in components" :key="c.code" class="fh-comp" :class="{ off: !c.available }">
            <div class="fh-comp-head">
              <span class="fh-comp-name">{{ $t(`financialHealth.components.${c.code}.name`) }}</span>
              <span v-if="c.available" class="fh-comp-score tabular">{{ formatScore(c.score) }} / 100</span>
              <span v-else class="fh-comp-score muted">{{ $t('financialHealth.notCalculated') }}</span>
            </div>
            <p class="fh-comp-desc">{{ componentDescription($t, c) }}</p>
            <div v-if="c.available" class="fh-bar" role="presentation">
              <span :style="{ width: Math.max(0, Math.min(100, c.score)) + '%' }"></span>
            </div>
            <button
              v-else-if="unavailableAction(c.code)"
              type="button"
              class="btn btn-secondary btn-sm fh-comp-btn"
              @click="run(unavailableAction(c.code))"
            >
              {{ $t(`financialHealth.actions.${unavailableAction(c.code)}.button`) }}
            </button>
          </li>
        </ul>
      </div>

      <!-- 4. Öneriler -->
      <div v-if="actions.length" class="card">
        <div class="card-head">
          <div class="card-title">{{ $t('financialHealth.actionsTitle') }}</div>
        </div>
        <ul class="fh-actions">
          <li v-for="a in actions" :key="a.code" class="fh-action">
            <span class="fh-action-icon"><vue-feather :type="actionIcon(a.code)" size="16"></vue-feather></span>
            <span class="fh-action-text">{{ actionText($t, a, dto.currency) }}</span>
            <button type="button" class="btn btn-secondary btn-sm" @click="run(a.code, a.params)">
              {{ $t(`financialHealth.actions.${a.code}.button`) }}
            </button>
          </li>
        </ul>
      </div>

      <!-- 5. Dipnot -->
      <div class="fh-footnote">
        <p>{{ $t('financialHealth.footnote', { currency: dto.currency?.code || '—' }) }}</p>
        <details>
          <summary>{{ $t('financialHealth.howTitle') }}</summary>
          <p>{{ $t('financialHealth.howText', { currency: dto.currency?.code || '—' }) }}</p>
        </details>
      </div>
    </div>
  </div>
</template>

<script>
import { Chart } from 'chart.js/auto';
import EmptyState from '@/components/ui/EmptyState.vue';
import ScoreChange from '@/components/financialHealth/ScoreChange.vue';
import financialHealthService from '@/services/financialHealth.service';
import { themeColors, baseTooltip } from '@/utils/chart';
import { intlLocale } from '@/utils/format';
import {
  BAND_COLOR, BAND_RANGES, knownActions, knownComponents, periodLabel, periodParam,
  componentDescription, unavailableAction, actionText, runAction, shouldMarkViewed,
} from '@/utils/financialHealth';

const ACTION_ICONS = {
  ADD_INCOME: 'arrow-down-left',
  BUDGET_EXCEEDED: 'alert-circle',
  LABEL_TRANSACTIONS: 'tag',
  BUILD_CUSHION: 'shield',
  CREATE_BUDGET: 'sliders',
  NEGATIVE_MONTHS: 'trending-down',
  TRACK_MORE: 'edit-3',
};

// Grafiğin arka planına bant aralıklarını açık renkli yatay şeritler olarak çizer.
const bandBackground = {
  id: 'fhBandBackground',
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea, scales } = chart;
    if (!chartArea) return;
    ctx.save();
    BAND_RANGES.forEach((r) => {
      const top = scales.y.getPixelForValue(r.to);
      const bottom = scales.y.getPixelForValue(r.from);
      ctx.fillStyle = BAND_COLOR[r.band].hex + '14';
      ctx.fillRect(chartArea.left, top, chartArea.right - chartArea.left, bottom - top);
    });
    ctx.restore();
  },
};

export default {
  name: 'FinancialHealthPage',
  components: { EmptyState, ScoreChange },
  data() {
    return { dto: null, loading: false, loadError: false, chart: null, requestId: 0 };
  },
  computed: {
    requestedPeriod() {
      const p = String(this.$route.query.period || '');
      return /^\d{4}-(0[1-9]|1[0-2])$/.test(p) ? p : null;
    },
    currentPeriod() {
      return periodParam(this.dto?.period);
    },
    bandStyle() {
      return BAND_COLOR[this.dto?.band] || BAND_COLOR.GOOD;
    },
    components() {
      return knownComponents(this.dto?.components);
    },
    actions() {
      return knownActions(this.dto?.actions);
    },
    history() {
      return this.dto?.history || [];
    },
    scoredHistoryCount() {
      return this.history.filter((h) => h.status === 'scored').length;
    },
    // Ay seçici yalnızca geçmişteki aylar (yeniden eskiye).
    periodOptions() {
      return [...this.history].reverse().map((h) => ({
        value: periodParam(h.period),
        text: periodLabel(h.period, { year: true }),
      }));
    },
    moverText() {
      const m = this.dto?.topMover;
      if (!m || !this.$te(`financialHealth.components.${m.code}.nameInSentence`)) return '';
      const component = this.$t(`financialHealth.components.${m.code}.nameInSentence`);
      return this.$t(m.change > 0 ? 'financialHealth.topMoverUp' : 'financialHealth.topMoverDown', { component });
    },
    theme() {
      return this.$store.state.ui.theme;
    },
  },
  watch: {
    requestedPeriod() {
      this.load();
    },
    theme() {
      this.$nextTick(() => this.renderChart());
    },
    '$i18n.locale'() {
      this.$nextTick(() => this.renderChart());
    },
  },
  mounted() {
    this.load();
  },
  beforeUnmount() {
    this.destroyChart();
  },
  methods: {
    periodLabel,
    componentDescription,
    unavailableAction,
    actionText,
    actionIcon: (code) => ACTION_ICONS[code] || 'chevron-right',
    formatScore(score) {
      return new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 1 }).format(score ?? 0);
    },
    async load(force = false) {
      const id = ++this.requestId;
      this.loading = true;
      this.loadError = false;
      try {
        let dto;
        try {
          dto = await financialHealthService.get(this.requestedPeriod, { force });
        } catch (err) {
          // Hatalı/gelecek ay (400): son skora düş.
          if (err?.response?.status === 400 && this.requestedPeriod) {
            this.$router.replace({ query: {} });
            return;
          }
          throw err;
        }
        if (id !== this.requestId) return;
        this.dto = dto;
        if (dto && dto.status !== 'notAvailable' && shouldMarkViewed(dto.period)) {
          financialHealthService.markViewed();
        }
        await this.$nextTick();
        this.renderChart();
      } catch {
        if (id === this.requestId) this.loadError = true;
      } finally {
        if (id === this.requestId) this.loading = false;
      }
    },
    selectPeriod(value) {
      this.$router.replace({ query: { period: value } });
    },
    run(code, params) {
      runAction(this, code, this.dto, params);
    },
    destroyChart() {
      if (this.chart) {
        this.chart.destroy();
        this.chart = null;
      }
    },
    renderChart() {
      this.destroyChart();
      const canvas = this.$refs.chart;
      if (!canvas || this.scoredHistoryCount < 2) return;
      const colors = themeColors();
      const primary = (getComputedStyle(document.documentElement).getPropertyValue('--primary') || '').trim() || '#10b981';
      const current = this.currentPeriod;

      this.chart = new Chart(canvas, {
        type: 'line',
        plugins: [bandBackground],
        data: {
          labels: this.history.map((h) => periodLabel(h.period, { short: true })),
          datasets: [
            {
              label: this.$t('financialHealth.title'),
              // insufficientData aylar boşluk (null), sıfır değil.
              data: this.history.map((h) => (h.status === 'scored' ? h.score : null)),
              spanGaps: false,
              borderColor: primary,
              backgroundColor: primary,
              borderWidth: 2.5,
              tension: 0.3,
              pointRadius: this.history.map((h) => (periodParam(h.period) === current ? 6 : 3.5)),
              pointHoverRadius: 7,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 300 },
          plugins: {
            legend: { display: false },
            tooltip: {
              ...baseTooltip(colors),
              callbacks: {
                title: (items) => periodLabel(this.history[items[0].dataIndex]?.period, { year: true }),
              },
            },
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: colors.text3, font: { family: colors.font } } },
            y: {
              min: 0,
              max: 100,
              ticks: { stepSize: 20, color: colors.text3, font: { family: colors.font } },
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
.fh-page > :deep(*) {
  max-width: 820px;
}

.fh-hero {
  padding: 20px;
}

.fh-hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.fh-eyebrow {
  font-size: 12.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-3);
}

.fh-heading {
  margin: 4px 0 0;
  font-size: 20px;
  color: inherit;
}

.fh-select {
  width: auto;
  min-width: 150px;
}

.fh-score-row {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-top: 18px;
}

.fh-score {
  font-size: 64px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.03em;
}

.fh-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.fh-band {
  font-size: 14px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
}

.fh-mover,
.fh-insufficient {
  margin: 14px 0 0;
  color: var(--text-2);
}

.fh-chart-wrap {
  height: 240px;
  padding: 14px 16px 16px;
}

.fh-note {
  margin: 0;
  padding: 16px 20px 18px;
  color: var(--text-3);
}

.fh-components,
.fh-actions {
  list-style: none;
  margin: 0;
  padding: 0;
}

.fh-comp {
  padding: 14px 20px;
}

.fh-comp + .fh-comp,
.fh-action + .fh-action {
  border-top: 1px solid var(--border);
}

.fh-comp-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-weight: 600;
}

.fh-comp-score.muted {
  color: var(--text-3);
  font-weight: 500;
}

.fh-comp-desc {
  margin: 4px 0 10px;
  font-size: 13px;
  color: var(--text-3);
}

.fh-comp.off .fh-comp-name {
  color: var(--text-3);
}

.fh-bar {
  height: 8px;
  border-radius: 999px;
  background: var(--border);
  overflow: hidden;
}

.fh-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--primary);
}

.fh-comp-btn {
  margin-top: 2px;
}

.fh-action {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
}

.fh-action-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--primary-soft);
  color: var(--primary);
}

.fh-action-text {
  flex: 1;
  font-size: 14px;
}

.fh-footnote {
  font-size: 13px;
  color: var(--text-3);
}

.fh-footnote p {
  margin: 0 0 8px;
}

.fh-footnote summary {
  cursor: pointer;
  color: var(--primary);
  font-weight: 500;
}

@media (max-width: 575px) {
  .fh-hero-top {
    flex-direction: column;
  }

  .fh-select {
    width: 100%;
  }

  .fh-action {
    flex-wrap: wrap;
  }

  .fh-action .btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
