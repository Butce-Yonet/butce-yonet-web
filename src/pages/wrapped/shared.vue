<template>
  <div class="shared-page">
    <div class="sp-frame" :style="{ background: background }">
      <div class="sp-brand">Bütçe Yönet</div>

      <div v-if="loading" class="sp-body">
        <div class="skeleton sp-sk" style="width: 60%; height: 18px"></div>
        <div class="skeleton sp-sk" style="width: 80%; height: 44px"></div>
      </div>

      <div v-else-if="notFound || error" class="sp-body">
        <vue-feather :type="notFound ? 'search' : 'wifi-off'" size="40"></vue-feather>
        <h1 class="sp-title">{{ $t(notFound ? 'wrapped.shared.notFoundTitle' : 'wrapped.error.title') }}</h1>
        <p class="sp-text">{{ $t(notFound ? 'wrapped.shared.notFoundBody' : 'wrapped.error.body') }}</p>
        <a :href="ctaUrl" class="btn sp-cta">{{ $t('wrapped.shared.cta') }}</a>
      </div>

      <div v-else class="sp-body">
        <p class="sp-eyebrow">{{ $t('wrapped.shared.eyebrow', { year: data.year }) }}</p>
        <div class="sp-icon"><vue-feather :type="style.icon" size="44"></vue-feather></div>
        <h1 class="sp-title">{{ $t('wrapped.personas.' + persona + '.title') }}</h1>
        <p class="sp-text">{{ $t('wrapped.personas.' + persona + '.body') }}</p>

        <dl class="sp-stats">
          <div v-if="data.savingsRate != null"><dt>{{ $t('wrapped.summary.savingsRate') }}</dt><dd>{{ pct(data.savingsRate) }}</dd></div>
          <div v-if="data.transactionCount != null"><dt>{{ $t('wrapped.consistency.transactionCount') }}</dt><dd>{{ count(data.transactionCount) }}</dd></div>
          <div v-if="data.longestStreak != null"><dt>{{ $t('wrapped.consistency.longestStreak') }}</dt><dd>{{ $t('wrapped.days', { n: count(data.longestStreak) }) }}</dd></div>
          <div v-if="data.goalsCompleted != null"><dt>{{ $t('wrapped.share.goalsCompleted') }}</dt><dd>{{ count(data.goalsCompleted) }}</dd></div>
        </dl>

        <div v-if="data.topLabelShares && data.topLabelShares.length" class="sp-shares">
          <p>{{ $t('wrapped.shared.categoryMix') }}</p>
          <div class="sp-mix">
            <i v-for="(share, i) in data.topLabelShares" :key="i" :style="{ flex: share, opacity: 1 - i * 0.15 }"></i>
            <i class="rest" :style="{ flex: Math.max(0, 1 - sum(data.topLabelShares)) }"></i>
          </div>
        </div>

        <a :href="ctaUrl" class="btn sp-cta">{{ $t('wrapped.shared.cta') }}</a>
      </div>
    </div>
  </div>
</template>

<script>
import wrappedService from '@/services/wrapped.service';
import { formatPercent, formatCount, normalizePersona, PERSONA_STYLE } from '@/utils/wrapped';

// Paylaşılan özetin public sayfası (oturum gerekmez). Yanıt tutar ve isim içermez; sadece persona, oranlar ve sayılar.
export default {
  name: 'WrappedSharedPage',
  data() {
    return { loading: true, notFound: false, error: false, data: null };
  },
  computed: {
    persona() {
      return normalizePersona(this.data?.persona);
    },
    style() {
      return PERSONA_STYLE[this.persona];
    },
    background() {
      return `linear-gradient(160deg, ${this.style.from}, ${this.style.to})`;
    },
    ctaUrl() {
      return '/';
    },
  },
  async mounted() {
    document.title = `${this.$t('wrapped.shared.pageTitle')} · Bütçe Yönet`;
    try {
      this.data = await wrappedService.getShared(this.$route.params.token);
    } catch (e) {
      if (e?.response?.status === 404) this.notFound = true;
      else this.error = true;
    } finally {
      this.loading = false;
    }
  },
  methods: {
    pct: formatPercent,
    count: formatCount,
    sum(values) {
      return values.reduce((a, b) => a + b, 0);
    },
  },
};
</script>

<style scoped>
.shared-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  background: var(--bg);
}
.sp-frame {
  width: min(440px, 100%);
  min-height: min(780px, calc(100vh - 48px));
  border-radius: 28px;
  padding: 28px 28px 32px;
  color: #fff;
  display: flex;
  flex-direction: column;
  box-shadow: var(--shadow-lg);
}
.sp-brand {
  font-weight: 700;
  font-size: 15px;
  opacity: 0.9;
}
.sp-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  text-align: center;
}
.sp-sk {
  background: rgba(255, 255, 255, 0.2);
}
.sp-eyebrow {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.85;
}
.sp-icon {
  width: 96px;
  height: 96px;
  border-radius: 28px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.16);
}
.sp-title {
  margin: 0;
  color: inherit;
  font-size: clamp(30px, 8vw, 40px);
  font-weight: 800;
  letter-spacing: -0.02em;
}
.sp-text {
  margin: 0;
  max-width: 320px;
  font-size: 16px;
  line-height: 1.5;
  opacity: 0.9;
}
.sp-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
  margin: 8px 0 0;
}
.sp-stats > div {
  padding: 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.14);
}
.sp-stats dt {
  font-size: 12px;
  opacity: 0.8;
}
.sp-stats dd {
  margin: 4px 0 0;
  font-size: 20px;
  font-weight: 800;
}
.sp-shares {
  width: 100%;
}
.sp-shares p {
  margin: 0 0 8px;
  font-size: 13px;
  opacity: 0.85;
}
.sp-mix {
  display: flex;
  gap: 3px;
  height: 12px;
  border-radius: 999px;
  overflow: hidden;
}
.sp-mix i {
  background: #fff;
}
.sp-mix i.rest {
  background: rgba(255, 255, 255, 0.2);
}
.sp-cta {
  margin-top: 8px;
  background: #fff;
  color: #0f172a;
  border: 0;
  font-weight: 600;
}
</style>
