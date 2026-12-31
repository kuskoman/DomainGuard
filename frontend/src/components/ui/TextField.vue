<script setup lang="ts">
import { computed, useAttrs, useId } from "vue";

defineOptions({ inheritAttrs: false });

const model = defineModel<string>({ required: true });
const {
  label,
  error = "",
  hint = "",
  type = "text",
} = defineProps<{
  label: string;
  error?: string;
  hint?: string;
  type?: string;
}>();

const id = useId();
const attrs = useAttrs();
/** Everything except the class belongs to the input */
const inputAttrs = computed(() => ({ ...attrs, class: undefined }));
</script>

<template>
  <div class="field" :class="$attrs.class">
    <label :for="id">{{ label }}</label>
    <input
      :id="id"
      v-model="model"
      v-bind="inputAttrs"
      :type="type"
      :aria-invalid="!!error"
      :aria-describedby="error || hint ? `${id}-message` : undefined"
    />
    <p v-if="error || hint" :id="`${id}-message`" class="message" :class="{ error }">{{ error || hint }}</p>
  </div>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

.field {
  display: grid;
  gap: space(1);
}

label {
  font-weight: 600;
}

input {
  @include focus-ring;

  width: 100%;
  min-height: 2.75rem;
  padding: space(2) space(3);
  border: 1px solid color(muted);
  border-radius: $radius;
  background: color(ground);
  color: color(ink);

  &[aria-invalid="true"] {
    border-color: color(danger);
  }
}

.message {
  color: color(muted);
  font-size: 0.875rem;

  &.error {
    color: color(danger-text);
  }
}
</style>
