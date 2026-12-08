<template>
  <div class="card">
    <div class="card-head">
      <div>
        <div class="card-title">{{ $t('profile.data.title') }}</div>
        <div class="card-subtitle">{{ $t('profile.data.subtitle') }}</div>
      </div>
    </div>

    <div class="data-row">
      <span class="data-icon">
        <vue-feather type="refresh-cw" size="18"></vue-feather>
      </span>
      <div class="data-text">
        <span class="data-title">{{ $t('profile.data.recalculate.title') }}</span>
        <span class="data-desc">{{ $t('profile.data.recalculate.desc') }}</span>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" :disabled="busy" @click="recalculate">
        <span v-if="busy" class="spinner sm"></span>
        {{ $t('profile.data.recalculate.button') }}
      </button>
    </div>

    <div v-if="result" class="data-result" :class="result.tone" role="status">
      <vue-feather :type="result.icon" size="16"></vue-feather>
      <span>{{ result.text }}</span>
    </div>
  </div>
</template>

<script>
import reportService from '@/services/report.service';

// Sunucunun iş kuralı mesajları (404 + Messages). Ayırt etmek için içerikle eşleştirilir.
const COOLDOWN_MESSAGE = 'yakın zamanda yeniden hesaplandı';
const IN_FLIGHT_MESSAGE = 'henüz işleniyor';

function errorMessages(error) {
  const raw = error?.response?.data;
  return raw?.messages ?? raw?.Messages ?? [];
}

export default {
  name: 'ProfileData',
  data() {
    return { busy: false, result: null };
  },
  methods: {
    async recalculate() {
      this.busy = true;
      this.result = null;
      try {
        const response = await reportService.recalculate();
        const data = response.data?.data ?? response.data?.Data ?? {};
        this.result = this.successResult(data);
        if (data.repairedBucketCount > 0) {
          // Bütçe ve rapor ekranları bir sonraki açılışta / izliyorlarsa hemen yeniden yüklensin.
          this.$store.commit('ui/BUMP', ['transactions', 'budgets']);
        }
      } catch (error) {
        const messages = errorMessages(error);
        const text = messages.join(' ');
        if (error?.response?.status === 404 && text.includes(COOLDOWN_MESSAGE)) {
          this.result = { tone: 'info', icon: 'info', text: this.$t('profile.data.recalculate.cooldown') };
        } else if (error?.response?.status === 404 && text.includes(IN_FLIGHT_MESSAGE)) {
          this.result = { tone: 'warning', icon: 'clock', text: this.$t('profile.data.recalculate.inFlight') };
        } else {
          this.$toast.error(this.$t('profile.data.recalculate.error'));
        }
      } finally {
        this.busy = false;
      }
    },
    successResult(data) {
      if (data.limitExceeded) {
        return { tone: 'warning', icon: 'alert-triangle', text: this.$t('profile.data.recalculate.limitExceeded') };
      }
      if (!data.mismatchedBucketCount) {
        return { tone: 'success', icon: 'check-circle', text: this.$t('profile.data.recalculate.consistent') };
      }
      return {
        tone: 'success',
        icon: 'check-circle',
        text: this.$t('profile.data.recalculate.repaired', { n: data.repairedBucketCount }),
      };
    },
  },
};
</script>

<style scoped>
.data-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
}

.data-icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--primary-soft);
  color: var(--primary);
}

.data-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.data-title {
  font-size: 14px;
  font-weight: 600;
}

.data-desc {
  font-size: 12.5px;
  color: var(--text-3);
}

.data-result {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 20px 16px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 13px;
}

.data-result.success {
  background: var(--income-soft);
  color: var(--income);
}

.data-result.info {
  background: var(--info-soft);
  color: var(--info);
}

.data-result.warning {
  background: var(--warning-soft);
  color: var(--warning);
}

@media (max-width: 575px) {
  .data-row {
    flex-wrap: wrap;
  }

  .data-row .btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
