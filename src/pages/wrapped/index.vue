<template>
  <div class="page wrapped-page">
    <!-- Yükleniyor -->
    <div v-if="loading" class="wp-frame wp-state">
      <div class="skeleton" style="width: 60%; height: 18px"></div>
      <div class="skeleton" style="width: 80%; height: 42px"></div>
      <div class="skeleton" style="width: 50%; height: 18px"></div>
    </div>

    <!-- Hata -->
    <div v-else-if="error" class="wp-frame wp-state wp-plain">
      <vue-feather type="wifi-off" size="36"></vue-feather>
      <h3>{{ $t('wrapped.error.title') }}</h3>
      <p>{{ $t('wrapped.error.body') }}</p>
      <button type="button" class="btn btn-primary" @click="load">{{ $t('wrapped.error.retry') }}</button>
    </div>

    <!-- Hazırlanıyor -->
    <div v-else-if="data.status === 'notReady'" class="wp-frame wp-state wp-plain">
      <vue-feather type="clock" size="36"></vue-feather>
      <h3>{{ $t('wrapped.notReady.title', { year }) }}</h3>
      <p>{{ $t('wrapped.notReady.body') }}</p>
      <router-link to="/" class="btn btn-secondary">{{ $t('wrapped.backHome') }}</router-link>
    </div>

    <!-- Uygun değil -->
    <div v-else-if="data.status === 'notEligible'" class="wp-frame wp-state wp-plain">
      <vue-feather type="trending-up" size="36"></vue-feather>
      <h3>{{ $t('wrapped.notEligible.title', { next: year + 1 }) }}</h3>
      <p>{{ $t('wrapped.notEligible.body', { year }) }}</p>
      <button type="button" class="btn btn-primary" @click="addTransaction">
        <vue-feather type="plus" size="16"></vue-feather>
        {{ $t('wrapped.notEligible.cta') }}
      </button>
    </div>

    <!-- Kart akışı -->
    <div
      v-else
      class="wp-frame wp-story"
      :style="{ background: background }"
      tabindex="0"
      role="region"
      :aria-label="$t('wrapped.ariaLabel', { year })"
      :aria-roledescription="$t('wrapped.ariaRole')"
      @click="onFrameClick"
    >
      <div class="wp-progress">
        <span v-for="(c, i) in cards" :key="i" :class="{ done: i < index, current: i === index }"></span>
      </div>

      <div class="wp-top">
        <span class="wp-brand">Bütçe Yönet · {{ year }}</span>
        <router-link to="/" class="wp-close" :aria-label="$t('common.close')" @click.stop>
          <vue-feather type="x" size="20"></vue-feather>
        </router-link>
      </div>

      <transition :name="direction" mode="out-in">
        <wrapped-card-view
          :key="index"
          class="wp-card"
          :card="current"
          :year="year"
          :currency="data.currency"
          aria-live="polite"
        >
          <template #persona-actions>
            <button type="button" class="btn wp-share" @click.stop="shareOpen = true">
              <vue-feather type="share-2" size="16"></vue-feather>
              {{ $t('wrapped.share.cta') }}
            </button>
            <button type="button" class="wp-replay" @click.stop="go(0)">
              <vue-feather type="rotate-ccw" size="14"></vue-feather>
              {{ $t('wrapped.replay') }}
            </button>
          </template>
        </wrapped-card-view>
      </transition>

      <div class="wp-nav">
        <button type="button" class="wp-nav-btn" :disabled="index === 0" :aria-label="$t('wrapped.prev')" @click.stop="prev">
          <vue-feather type="chevron-left" size="20"></vue-feather>
        </button>
        <span class="wp-count">{{ index + 1 }} / {{ cards.length }}</span>
        <button type="button" class="wp-nav-btn" :disabled="index >= cards.length - 1" :aria-label="$t('wrapped.next')" @click.stop="next">
          <vue-feather type="chevron-right" size="20"></vue-feather>
        </button>
      </div>
    </div>

    <wrapped-share-sheet v-if="data && data.status === 'ready'" :open="shareOpen" :wrapped="data" @close="shareOpen = false" />
  </div>
</template>

<script>
import WrappedCardView from '@/components/wrapped/WrappedCardView.vue';
import WrappedShareSheet from '@/components/wrapped/WrappedShareSheet.vue';
import wrappedService from '@/services/wrapped.service';
import { logEvent } from '@/services/firebase.service';
import {
  WRAPPED_CARD_TYPES, CARD_GRADIENTS, PERSONA_STYLE, normalizePersona, markWrappedViewedLocally,
} from '@/utils/wrapped';

const SOURCES = ['push', 'mail', 'banner', 'menu'];

export default {
  name: 'WrappedPage',
  components: { WrappedCardView, WrappedShareSheet },
  data() {
    return {
      loading: true,
      error: false,
      data: null,
      index: 0,
      direction: 'next',
      shareOpen: false,
      viewedSent: false,
      seen: new Set(),
    };
  },
  computed: {
    year() {
      return Number(this.$route.params.year);
    },
    // İstemci sıralamaz/filtrelemez; sadece bilmediği kart tiplerini atlar.
    cards() {
      return (this.data?.cards || []).filter((c) => WRAPPED_CARD_TYPES.includes(c.type));
    },
    current() {
      return this.cards[this.index];
    },
    background() {
      if (!this.current) return undefined;
      const [from, to] = this.current.type === 'Persona'
        ? (({ from: f, to: t }) => [f, t])(PERSONA_STYLE[normalizePersona(this.current.data?.code)])
        : CARD_GRADIENTS[this.current.type] || ['#334155', '#0f172a'];
      return `linear-gradient(160deg, ${from}, ${to})`;
    },
  },
  watch: {
    '$route.params.year'() {
      this.load();
    },
    index() {
      this.trackCard();
    },
  },
  mounted() {
    document.addEventListener('keydown', this.onKeydown);
    const source = SOURCES.includes(this.$route.query.source) ? this.$route.query.source : 'menu';
    logEvent('wrapped_opened', { year: this.year, source });
    this.load();
  },
  beforeUnmount() {
    document.removeEventListener('keydown', this.onKeydown);
  },
  methods: {
    async load() {
      this.loading = true;
      this.error = false;
      this.index = 0;
      this.seen = new Set();
      try {
        this.data = await wrappedService.get(this.year);
        if (this.data?.status === 'ready' && this.cards.length) this.trackCard();
      } catch (e) {
        // Geçersiz yıl (400): ekran açılmaz.
        if (e?.response?.status === 400) {
          this.$router.replace('/');
          return;
        }
        this.error = true;
      } finally {
        this.loading = false;
      }
    },
    trackCard() {
      const card = this.current;
      if (!card || this.seen.has(this.index)) return;
      this.seen.add(this.index);
      logEvent('wrapped_card_viewed', { year: this.year, type: card.type, index: this.index });

      // İlk kart göründüğünde bir kez.
      if (!this.viewedSent) {
        this.viewedSent = true;
        markWrappedViewedLocally(this.year);
        wrappedService.markViewed(this.year).catch(() => {});
      }
      if (card.type === 'Persona') logEvent('wrapped_completed', { year: this.year, persona: this.data.persona });
    },
    go(i) {
      if (i < 0 || i >= this.cards.length || i === this.index) return;
      this.direction = i > this.index ? 'next' : 'prev';
      this.index = i;
    },
    next() {
      this.go(this.index + 1);
    },
    prev() {
      this.go(this.index - 1);
    },
    // Hikaye gibi: sol üçte birine dokunmak geri, gerisi ileri.
    onFrameClick(e) {
      const rect = e.currentTarget.getBoundingClientRect();
      if (e.clientX - rect.left < rect.width / 3) this.prev();
      else this.next();
    },
    onKeydown(e) {
      if (this.shareOpen || this.data?.status !== 'ready') return;
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        this.next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.prev();
      }
    },
    addTransaction() {
      logEvent('wrapped_not_eligible_cta', { year: this.year });
      this.$store.dispatch('ui/openModal', { type: 'transaction', mode: 'create' });
    },
  },
};
</script>

<style scoped>
.wrapped-page {
  display: flex;
  justify-content: center;
}
.wp-frame {
  position: relative;
  width: min(420px, 100%);
  aspect-ratio: 9 / 16;
  max-height: calc(100vh - var(--topbar-h) - 48px);
  border-radius: 28px;
  overflow: hidden;
}
.wp-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 32px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--border);
}
.wp-plain h3 {
  margin: 0;
  color: var(--text);
  font-size: 22px;
  font-weight: 700;
}
.wp-plain p {
  margin: 0;
  color: var(--text-2);
  max-width: 300px;
}
.wp-story {
  display: flex;
  flex-direction: column;
  color: #fff;
  padding: 16px 24px 20px;
  cursor: pointer;
  user-select: none;
  box-shadow: var(--shadow-lg);
  transition: background 0.4s var(--ease);
  outline: none;
}
.wp-story:focus-visible {
  box-shadow: var(--shadow-lg), var(--focus-ring);
}
.wp-progress {
  display: flex;
  gap: 4px;
}
.wp-progress span {
  flex: 1;
  height: 3px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.3);
}
.wp-progress span.done,
.wp-progress span.current {
  background: #fff;
}
.wp-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
}
.wp-brand {
  font-size: 13px;
  font-weight: 600;
  opacity: 0.85;
}
.wp-close {
  color: #fff;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
}
.wp-card {
  flex: 1;
  padding: 12px 0;
}
.wp-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.wp-nav-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 0;
  color: #fff;
  background: rgba(255, 255, 255, 0.16);
  display: grid;
  place-items: center;
  cursor: pointer;
}
.wp-nav-btn:disabled {
  opacity: 0.35;
  cursor: default;
}
.wp-count {
  font-size: 13px;
  opacity: 0.8;
  font-variant-numeric: tabular-nums;
}
.wp-share {
  margin-top: 8px;
  background: #fff;
  color: #0f172a;
  border: 0;
  font-weight: 600;
}
.wp-replay {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 0;
  background: none;
  color: #fff;
  opacity: 0.85;
  font-size: 13px;
  cursor: pointer;
}
.next-enter-active,
.next-leave-active,
.prev-enter-active,
.prev-leave-active {
  transition: opacity 0.2s var(--ease), transform 0.2s var(--ease);
}
.next-enter-from,
.prev-leave-to {
  opacity: 0;
  transform: translateX(24px);
}
.next-leave-to,
.prev-enter-from {
  opacity: 0;
  transform: translateX(-24px);
}
@media (prefers-reduced-motion: reduce) {
  .next-enter-active,
  .next-leave-active,
  .prev-enter-active,
  .prev-leave-active {
    transition: none;
  }
}
@media (max-width: 640px) {
  .wp-frame {
    border-radius: 20px;
    max-height: calc(100vh - var(--topbar-h) - var(--mobile-nav-h) - 24px);
  }
}
</style>
