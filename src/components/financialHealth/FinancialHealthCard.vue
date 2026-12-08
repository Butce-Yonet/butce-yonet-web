<template>
  <!-- notAvailable ve hata durumunda kart gösterilmez; skor yardımcı bir özellik, dashboard'u bozmamalı. -->
  <div v-if="visible" class="card fh-card">
    <div class="card-head">
      <div class="card-title">{{ $t('financialHealth.cardTitle', { month: periodLabel(dto.period) }) }}</div>
      <router-link :to="detailsLink" class="link-btn">
        {{ $t('financialHealth.details') }}
        <vue-feather type="arrow-right" size="14"></vue-feather>
      </router-link>
    </div>

    <div v-if="dto.status === 'scored'" class="fh-body">
      <div class="fh-score-row">
        <span class="fh-score tabular" :style="{ color: bandStyle.color }">{{ dto.score }}</span>
        <div class="fh-meta">
          <score-change :change="dto.scoreChange" :first="dto.previousScore == null" />
          <span class="fh-band" :style="{ color: bandStyle.color, background: bandStyle.soft }">
            {{ $t(`financialHealth.bands.${dto.band}`) }}
          </span>
        </div>
      </div>
      <p v-if="moverText" class="fh-mover">{{ moverText }}</p>
    </div>

    <div v-else class="fh-body">
      <p class="fh-insufficient">{{ $t('financialHealth.insufficient') }}</p>
      <div v-if="firstAction" class="fh-action">
        <span>{{ actionText($t, firstAction, dto.currency) }}</span>
        <button type="button" class="btn btn-secondary btn-sm" @click="run(firstAction)">
          {{ $t(`financialHealth.actions.${firstAction.code}.button`) }}
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import financialHealthService from '@/services/financialHealth.service';
import ScoreChange from '@/components/financialHealth/ScoreChange.vue';
import {
  BAND_COLOR, knownActions, periodLabel, periodParam, actionText, runAction, shouldMarkViewed,
} from '@/utils/financialHealth';

export default {
  name: 'FinancialHealthCard',
  components: { ScoreChange },
  data() {
    return { dto: null };
  },
  computed: {
    visible() {
      return !!this.dto && (this.dto.status === 'scored' || this.dto.status === 'insufficientData');
    },
    bandStyle() {
      return BAND_COLOR[this.dto?.band] || BAND_COLOR.GOOD;
    },
    detailsLink() {
      return { path: '/financial-health', query: { period: periodParam(this.dto?.period) } };
    },
    moverText() {
      const m = this.dto?.topMover;
      if (!m || !this.$te(`financialHealth.components.${m.code}.name`)) return '';
      const component = this.$t(`financialHealth.components.${m.code}.nameInSentence`);
      return this.$t(m.change > 0 ? 'financialHealth.topMoverUp' : 'financialHealth.topMoverDown', { component });
    },
    firstAction() {
      return knownActions(this.dto?.actions)[0] || null;
    },
  },
  async mounted() {
    try {
      this.dto = await financialHealthService.get();
    } catch {
      this.dto = null;
    }
    if (this.visible && shouldMarkViewed(this.dto.period)) financialHealthService.markViewed();
  },
  methods: {
    periodLabel,
    actionText,
    run(action) {
      runAction(this, action.code, this.dto, action.params);
    },
  },
};
</script>

<style scoped>
.fh-body {
  padding: 16px 20px 18px;
}

.fh-score-row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.fh-score {
  font-size: 48px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
}

.fh-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.fh-band {
  font-size: 13px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
}

.fh-mover {
  margin: 12px 0 0;
  color: var(--text-2);
  font-size: 14px;
}

.fh-insufficient {
  margin: 0 0 10px;
  color: var(--text-2);
}

.fh-action {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 13.5px;
}
</style>
