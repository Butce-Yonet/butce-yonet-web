<template>
  <base-date-picker v-bind="pickerAttrs">
    <template v-for="(_, name) in $slots" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps || {}"></slot>
    </template>
  </base-date-picker>
</template>

<script>
import { VueDatePicker } from '@vuepic/vue-datepicker';

// Small screens (phones, short landscape windows) show the calendar centered
// on screen instead of anchored to the input, so it is never cut off.
const COMPACT_QUERY = '(max-width: 640px), (max-height: 560px)';

// Registered globally as <VueDatePicker>; adds app-wide defaults so pickers
// inside modals are always fully visible:
// - `teleport` without a value: the library types it as [String, Boolean], so
//   a bare attribute arrives as '' and is ignored. The menu then renders inside
//   the scrollable modal body and gets clipped. Normalise it to 'body'.
// - `position: fixed` + cross-axis shift keep the menu inside the viewport.
export default {
  name: 'AppDatePicker',
  components: { BaseDatePicker: VueDatePicker },
  inheritAttrs: false,
  data() {
    return { compact: false, mql: null };
  },
  computed: {
    pickerAttrs() {
      const attrs = { ...this.$attrs };
      const inline = attrs.inline !== undefined && attrs.inline !== false;
      if (inline) return attrs;

      if (attrs.teleport === undefined || attrs.teleport === '' || attrs.teleport === true) {
        attrs.teleport = 'body';
      }
      attrs.floating = {
        strategy: 'fixed',
        flip: { padding: 8 },
        shift: { crossAxis: true, padding: 8 },
        ...(attrs.floating || {}),
      };
      if (attrs.centered === undefined && this.compact) attrs.centered = true;
      return attrs;
    },
  },
  mounted() {
    if (!window.matchMedia) return;
    this.mql = window.matchMedia(COMPACT_QUERY);
    this.compact = this.mql.matches;
    this.mql.addEventListener?.('change', this.onMediaChange);
  },
  beforeUnmount() {
    this.mql?.removeEventListener?.('change', this.onMediaChange);
  },
  methods: {
    onMediaChange(e) {
      this.compact = e.matches;
    },
  },
};
</script>
