<template>
  <span v-if="first" class="fh-change first">{{ $t('financialHealth.firstScore') }}</span>
  <span v-else-if="change > 0" class="fh-change up">▲ {{ change }}</span>
  <span v-else-if="change < 0" class="fh-change down">▼ {{ Math.abs(change) }}</span>
  <span v-else class="fh-change flat">{{ $t('financialHealth.unchanged') }}</span>
</template>

<script>
export default {
  name: 'ScoreChange',
  props: {
    change: { type: Number, default: null },
    first: { type: Boolean, default: false },
  },
};
</script>

<style scoped>
.fh-change {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
}

.up {
  color: var(--income);
  background: var(--income-soft);
}

.down {
  color: var(--danger);
  background: var(--danger-soft);
}

.flat {
  color: var(--text-3);
  background: var(--surface-2, rgba(148, 163, 184, 0.14));
}

.first {
  color: var(--info);
  background: var(--info-soft);
}
</style>
