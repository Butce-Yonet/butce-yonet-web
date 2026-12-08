<template>
  <div class="wc" :class="'wc-' + card.type">
    <!-- Summary -->
    <template v-if="card.type === 'Summary'">
      <p class="wc-eyebrow">{{ $t('wrapped.summary.eyebrow', { year }) }}</p>
      <h3 class="wc-title">{{ $t('wrapped.summary.title') }}</h3>
      <div class="wc-ring" :style="{ '--p': ringDeg(d.savingsRate) }">
        <div class="wc-ring-inner">
          <strong>{{ pct(d.savingsRate) }}</strong>
          <span>{{ $t('wrapped.summary.savingsRate') }}</span>
        </div>
      </div>
      <dl class="wc-stats three">
        <div><dt>{{ $t('wrapped.summary.income') }}</dt><dd>{{ money(d.income) }}</dd></div>
        <div><dt>{{ $t('wrapped.summary.expense') }}</dt><dd>{{ money(d.expense) }}</dd></div>
        <div><dt>{{ $t('wrapped.summary.net') }}</dt><dd>{{ money(d.net) }}</dd></div>
      </dl>
      <p v-if="d.otherCurrencies && d.otherCurrencies.length" class="wc-note">
        {{ $t('wrapped.summary.otherCurrencies', { list: otherCurrenciesText }) }}
      </p>
    </template>

    <!-- TopLabel -->
    <template v-else-if="card.type === 'TopLabel'">
      <p class="wc-eyebrow">{{ $t('wrapped.topLabel.eyebrow') }}</p>
      <h3 class="wc-hero ellipsis" :title="d.labelName">{{ d.labelName }}</h3>
      <p class="wc-body">{{ $t('wrapped.topLabel.body', { label: d.labelName, share: pct(d.share) }) }}</p>
      <p class="wc-amount">{{ money(d.amount) }}</p>
    </template>

    <!-- TopLabels -->
    <template v-else-if="card.type === 'TopLabels'">
      <p class="wc-eyebrow">{{ $t('wrapped.topLabels.eyebrow') }}</p>
      <h3 class="wc-title">{{ $t('wrapped.topLabels.title') }}</h3>
      <ol class="wc-bars">
        <li v-for="(item, i) in d.items" :key="i">
          <div class="wc-bar-head">
            <span class="ellipsis" :title="item.labelName">{{ item.labelName }}</span>
            <span>{{ pct(item.share) }}</span>
          </div>
          <div class="wc-bar"><i :style="{ width: Math.max(4, item.share * 100) + '%' }"></i></div>
        </li>
      </ol>
    </template>

    <!-- PeakMonth / LowestMonth -->
    <template v-else-if="card.type === 'PeakMonth' || card.type === 'LowestMonth'">
      <p class="wc-eyebrow">{{ $t(card.type === 'PeakMonth' ? 'wrapped.peakMonth.eyebrow' : 'wrapped.lowestMonth.eyebrow') }}</p>
      <h3 class="wc-hero">{{ month(d.month) }}</h3>
      <p class="wc-body">{{ $t(card.type === 'PeakMonth' ? 'wrapped.peakMonth.body' : 'wrapped.lowestMonth.body') }}</p>
      <p class="wc-amount">{{ money(d.amount) }}</p>
    </template>

    <!-- BiggestExpense -->
    <template v-else-if="card.type === 'BiggestExpense'">
      <p class="wc-eyebrow">{{ $t('wrapped.biggestExpense.eyebrow') }}</p>
      <h3 class="wc-hero ellipsis" :title="d.name">{{ d.name || '—' }}</h3>
      <p class="wc-amount">{{ money(d.amount) }}</p>
      <p class="wc-body">{{ dateOnly(d.date) }}</p>
    </template>

    <!-- FavoritePlace -->
    <template v-else-if="card.type === 'FavoritePlace'">
      <p class="wc-eyebrow">{{ $t('wrapped.favoritePlace.eyebrow') }}</p>
      <h3 class="wc-hero ellipsis" :title="cap(d.name)">{{ cap(d.name) }}</h3>
      <p class="wc-body">{{ $t('wrapped.favoritePlace.body', { count: count(d.count) }) }}</p>
      <p class="wc-amount">{{ money(d.amount) }}</p>
    </template>

    <!-- SpendingHabit -->
    <template v-else-if="card.type === 'SpendingHabit'">
      <p class="wc-eyebrow">{{ $t('wrapped.spendingHabit.eyebrow') }}</p>
      <h3 class="wc-hero">{{ day(d.dayOfWeek) }}</h3>
      <p class="wc-body">{{ $t('wrapped.spendingHabit.body', { share: pct(d.share) }) }}</p>
    </template>

    <!-- Consistency -->
    <template v-else-if="card.type === 'Consistency'">
      <p class="wc-eyebrow">{{ $t('wrapped.consistency.eyebrow') }}</p>
      <h3 class="wc-title">{{ $t('wrapped.consistency.title') }}</h3>
      <dl class="wc-stats">
        <div><dt>{{ $t('wrapped.consistency.transactionCount') }}</dt><dd>{{ count(d.transactionCount) }}</dd></div>
        <div><dt>{{ $t('wrapped.consistency.activeDays') }}</dt><dd>{{ count(d.activeDays) }}</dd></div>
        <div><dt>{{ $t('wrapped.consistency.longestStreak') }}</dt><dd>{{ $t('wrapped.days', { n: count(d.longestStreak) }) }}</dd></div>
      </dl>
    </template>

    <!-- Goals -->
    <template v-else-if="card.type === 'Goals'">
      <p class="wc-eyebrow">{{ $t('wrapped.goals.eyebrow') }}</p>
      <h3 class="wc-hero">{{ d.completed }} / {{ d.total }}</h3>
      <p class="wc-body">{{ $t('wrapped.goals.body') }}</p>
      <p v-if="d.saved > 0" class="wc-amount">{{ $t('wrapped.goals.saved', { amount: money(d.saved) }) }}</p>
    </template>

    <!-- BudgetDiscipline -->
    <template v-else-if="card.type === 'BudgetDiscipline'">
      <p class="wc-eyebrow">{{ $t('wrapped.budgetDiscipline.eyebrow') }}</p>
      <h3 class="wc-hero">{{ d.monthsWithin }} / {{ d.monthsTracked }}</h3>
      <p class="wc-body">{{ $t('wrapped.budgetDiscipline.body') }}</p>
    </template>

    <!-- Subscriptions -->
    <template v-else-if="card.type === 'Subscriptions'">
      <p class="wc-eyebrow">{{ $t('wrapped.subscriptions.eyebrow') }}</p>
      <h3 class="wc-hero">{{ money(d.yearlyCost) }}</h3>
      <p class="wc-body">{{ $t('wrapped.subscriptions.body', { count: count(d.count) }) }}</p>
    </template>

    <!-- Persona -->
    <template v-else-if="card.type === 'Persona'">
      <p class="wc-eyebrow">{{ $t('wrapped.persona.eyebrow', { year }) }}</p>
      <div class="wc-persona-icon"><vue-feather :type="personaStyle.icon" size="44"></vue-feather></div>
      <h3 class="wc-hero">{{ $t('wrapped.personas.' + persona + '.title') }}</h3>
      <p class="wc-body">{{ $t('wrapped.personas.' + persona + '.body') }}</p>
      <slot name="persona-actions"></slot>
    </template>
  </div>
</template>

<script>
import { formatMoney } from '@/utils/format';
import {
  formatPercent, monthName, dayName, formatDateOnly, formatCount, capitalize, normalizePersona, PERSONA_STYLE,
} from '@/utils/wrapped';

export default {
  name: 'WrappedCardView',
  props: {
    card: { type: Object, required: true },
    year: { type: Number, required: true },
    currency: { type: Object, default: null },
  },
  computed: {
    d() {
      return this.card.data || {};
    },
    persona() {
      return normalizePersona(this.d.code);
    },
    personaStyle() {
      return PERSONA_STYLE[this.persona];
    },
    otherCurrenciesText() {
      return (this.d.otherCurrencies || []).map((c) => formatMoney(c.expense, c.code, { decimals: 0 })).join(', ');
    },
  },
  methods: {
    // Büyük kart başlıklarında tutarlar kesirsiz.
    money(amount) {
      return formatMoney(amount, this.currency?.code, { decimals: 0 });
    },
    pct: formatPercent,
    month: monthName,
    day: dayName,
    dateOnly: formatDateOnly,
    count: formatCount,
    cap: capitalize,
    ringDeg(ratio) {
      return `${Math.round(Math.min(1, Math.max(0, ratio || 0)) * 360)}deg`;
    },
  },
};
</script>

<style scoped>
.wc {
  color: inherit;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 14px;
  width: 100%;
  min-width: 0;
}
.wc-eyebrow {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.8;
}
.wc-title {
  margin: 0;
  color: inherit;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.25;
}
.wc-hero {
  margin: 0;
  color: inherit;
  max-width: 100%;
  font-size: clamp(32px, 9vw, 44px);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
}
.wc-body {
  margin: 0;
  max-width: 300px;
  font-size: 16px;
  line-height: 1.5;
  opacity: 0.9;
}
.wc-amount {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.wc-note {
  margin: 0;
  font-size: 13px;
  opacity: 0.75;
}
.ellipsis {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wc-stats {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  width: 100%;
  margin: 4px 0 0;
}
.wc-stats.three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.wc-stats > div {
  padding: 12px 10px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.12);
  min-width: 0;
}
.wc-stats dt {
  font-size: 12px;
  font-weight: 500;
  opacity: 0.8;
}
.wc-stats dd {
  margin: 4px 0 0;
  color: inherit;
  font-size: 18px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wc-stats.three dd {
  font-size: 15px;
}
.wc-ring {
  --p: 0deg;
  width: 148px;
  height: 148px;
  border-radius: 50%;
  background: conic-gradient(#fff var(--p), rgba(255, 255, 255, 0.18) 0);
  display: grid;
  place-items: center;
}
.wc-ring-inner {
  width: 118px;
  height: 118px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.16);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.wc-ring-inner strong {
  font-size: 30px;
  font-weight: 800;
}
.wc-ring-inner span {
  font-size: 11px;
  opacity: 0.85;
}
.wc-bars {
  list-style: none;
  margin: 4px 0 0;
  padding: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
  text-align: left;
}
.wc-bar-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 6px;
  min-width: 0;
}
.wc-bar {
  height: 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}
.wc-bar i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #fff;
}
.wc-persona-icon {
  width: 96px;
  height: 96px;
  border-radius: 28px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.16);
}
</style>
