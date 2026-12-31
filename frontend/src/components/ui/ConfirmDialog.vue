<script setup lang="ts">
import { useTemplateRef } from "vue";
import BaseButton from "./BaseButton.vue";

const {
  title,
  confirmLabel,
  loading = false,
} = defineProps<{ title: string; confirmLabel: string; loading?: boolean }>();
const emit = defineEmits<{ confirm: [] }>();

const dialog = useTemplateRef("dialog");

defineExpose({
  open: () => dialog.value?.showModal(),
  close: () => dialog.value?.close(),
});
</script>

<template>
  <dialog ref="dialog" :aria-label="title">
    <form novalidate @submit.prevent="emit('confirm')">
      <h2>{{ title }}</h2>
      <slot />
      <div class="actions">
        <BaseButton variant="quiet" @click="dialog?.close()">Cancel</BaseButton>
        <BaseButton type="submit" variant="danger" :loading="loading">{{ confirmLabel }}</BaseButton>
      </div>
    </form>
  </dialog>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

dialog {
  width: min(28rem, calc(100vw - #{space(8)}));
  padding: space(6);
  border: 0;
  border-radius: $radius;
  background: color(ground);
  color: color(ink);

  &::backdrop {
    background: rgb(5 20 25 / 60%);
  }
}

form {
  display: grid;
  gap: space(4);
}

h2 {
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  gap: space(2);
  justify-content: flex-end;
}
</style>
