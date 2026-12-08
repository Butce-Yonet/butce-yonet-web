<template>
  <app-modal :open="open" :title="$t('wrapped.share.title')" icon="share-2" size="sm" @close="$emit('close')">
    <div class="ws">
      <div class="ws-preview">
        <img v-if="previewUrl" :src="previewUrl" :alt="$t('wrapped.share.previewAlt')" />
      </div>

      <label class="ws-toggle">
        <input v-model="showAmounts" type="checkbox" />
        <span>
          <strong>{{ $t('wrapped.share.showAmounts') }}</strong>
          <small>{{ $t('wrapped.share.showAmountsHint') }}</small>
        </span>
      </label>

      <div class="ws-actions">
        <button type="button" class="btn btn-primary" :disabled="busy" @click="shareImage">
          <vue-feather type="image" size="16"></vue-feather>
          {{ canShareFiles ? $t('wrapped.share.shareImage') : $t('wrapped.share.downloadImage') }}
        </button>
        <button type="button" class="btn btn-secondary" :disabled="busy" @click="shareLink">
          <vue-feather type="link" size="16"></vue-feather>
          {{ $t('wrapped.share.shareLink') }}
        </button>
      </div>
      <p class="ws-hint">{{ $t('wrapped.share.linkHint') }}</p>
    </div>
  </app-modal>
</template>

<script>
import AppModal from '@/components/ui/AppModal.vue';
import wrappedService from '@/services/wrapped.service';
import { logEvent } from '@/services/firebase.service';
import { renderShareImage, canvasToBlob } from '@/utils/wrappedImage';

export default {
  name: 'WrappedShareSheet',
  components: { AppModal },
  props: {
    open: { type: Boolean, default: false },
    wrapped: { type: Object, required: true },
  },
  emits: ['close'],
  data() {
    return { showAmounts: false, previewUrl: null, busy: false };
  },
  computed: {
    canShareFiles() {
      try {
        const probe = new File([''], 'probe.png', { type: 'image/png' });
        return Boolean(navigator.canShare && navigator.canShare({ files: [probe] }));
      } catch {
        return false;
      }
    },
  },
  watch: {
    open(value) {
      // "Tutarları göster" her paylaşımda kapalı başlar; tercih kaydedilmez.
      if (value) {
        this.showAmounts = false;
        this.renderPreview();
      }
    },
    showAmounts() {
      this.renderPreview();
    },
  },
  methods: {
    renderPreview() {
      this.previewUrl = renderShareImage(this.wrapped, { showAmounts: this.showAmounts }).toDataURL('image/png');
    },
    fileName() {
      return `butce-yonet-${this.wrapped.year}.png`;
    },
    async shareImage() {
      this.busy = true;
      try {
        const blob = await canvasToBlob(renderShareImage(this.wrapped, { showAmounts: this.showAmounts }));
        const file = new File([blob], this.fileName(), { type: 'image/png' });
        logEvent('wrapped_shared', { year: this.wrapped.year, method: 'image', amountsVisible: this.showAmounts });

        if (this.canShareFiles) {
          await navigator.share({ files: [file], title: this.$t('wrapped.share.imageHeading', { year: this.wrapped.year }) });
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = this.fileName();
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
      } catch (e) {
        if (e?.name !== 'AbortError') this.$toast.error(this.$t('wrapped.share.error'));
      } finally {
        this.busy = false;
      }
    },
    async shareLink() {
      this.busy = true;
      try {
        const { url } = await wrappedService.share(this.wrapped.year);
        logEvent('wrapped_shared', { year: this.wrapped.year, method: 'link', amountsVisible: false });

        if (navigator.share) {
          await navigator.share({ url, title: this.$t('wrapped.share.imageHeading', { year: this.wrapped.year }) });
        } else {
          await navigator.clipboard.writeText(url);
          this.$toast.success(this.$t('wrapped.share.linkCopied'));
        }
      } catch (e) {
        if (e?.name !== 'AbortError') this.$toast.error(this.$t('wrapped.share.error'));
      } finally {
        this.busy = false;
      }
    },
  },
};
</script>

<style scoped>
.ws {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.ws-preview {
  align-self: center;
  width: 180px;
  aspect-ratio: 9 / 16;
  border-radius: 16px;
  overflow: hidden;
  background: var(--surface-3);
  box-shadow: var(--shadow-md);
}
.ws-preview img {
  width: 100%;
  height: 100%;
  display: block;
}
.ws-toggle {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  cursor: pointer;
}
.ws-toggle input {
  margin-top: 3px;
}
.ws-toggle span {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ws-toggle small {
  color: var(--text-3);
}
.ws-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.ws-actions .btn {
  justify-content: center;
}
.ws-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
}
@media (max-width: 420px) {
  .ws-actions {
    grid-template-columns: 1fr;
  }
}
</style>
