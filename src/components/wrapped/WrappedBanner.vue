<template>
  <router-link
    v-if="visible"
    :to="`/wrapped/${year}?source=banner`"
    class="wb"
    :class="{ compact: viewed }"
  >
    <span class="wb-icon"><vue-feather type="gift" :size="viewed ? 16 : 22"></vue-feather></span>
    <span class="wb-text">
      <strong>{{ $t(viewed ? 'wrapped.banner.compactTitle' : 'wrapped.banner.title', { year }) }}</strong>
      <small v-if="!viewed">{{ $t('wrapped.banner.body') }}</small>
    </span>
    <vue-feather type="arrow-right" size="18" class="wb-arrow"></vue-feather>
  </router-link>
</template>

<script>
import wrappedService from '@/services/wrapped.service';
import { wrappedYear, isWrappedSeason, isWrappedViewedLocally } from '@/utils/wrapped';

// Ana sayfa banner'ı: 1-31 Ocak, sadece özet hazırsa (status = ready). Bildirimi henüz almamış
// kullanıcılar da özete buradan ulaşır. Görüntülendikten sonra küçülür.
export default {
  name: 'WrappedBanner',
  data() {
    return { visible: false, viewed: false, year: wrappedYear() };
  },
  async mounted() {
    if (!this.year || !isWrappedSeason()) return;
    try {
      const data = await wrappedService.get(this.year);
      this.visible = data?.status === 'ready';
      this.viewed = isWrappedViewedLocally(this.year);
    } catch {
      // Banner opsiyonel; hata ana sayfayı etkilemesin.
    }
  },
};
</script>

<style scoped>
.wb {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  border-radius: var(--radius-lg);
  color: #fff;
  text-decoration: none;
  background: linear-gradient(120deg, #059669, #4f46e5);
  box-shadow: var(--shadow-md);
  transition: transform 0.15s var(--ease), box-shadow 0.15s var(--ease);
}
.wb:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-lg);
}
.wb.compact {
  padding: 10px 14px;
  box-shadow: none;
}
.wb-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.18);
  flex-shrink: 0;
}
.wb.compact .wb-icon {
  width: 30px;
  height: 30px;
  border-radius: 9px;
}
.wb-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}
.wb-text strong {
  font-size: 15px;
}
.wb.compact .wb-text strong {
  font-size: 14px;
  font-weight: 600;
}
.wb-text small {
  opacity: 0.9;
  font-size: 13px;
}
.wb-arrow {
  flex-shrink: 0;
}
</style>
