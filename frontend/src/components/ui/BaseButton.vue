<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from "vue-router";

const {
  variant = "primary",
  type = "button",
  loading = false,
  to = undefined,
} = defineProps<{
  variant?: "primary" | "quiet" | "danger";
  type?: "button" | "submit";
  loading?: boolean;
  to?: RouteLocationRaw;
}>();
</script>

<template>
  <RouterLink v-if="to" :to="to" class="button" :data-variant="variant">
    <slot />
  </RouterLink>
  <button v-else :type="type" class="button" :data-variant="variant" :disabled="loading" :aria-busy="loading">
    <slot />
  </button>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

.button {
  @include focus-ring;

  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.75rem;
  padding: space(2) space(4);
  border: 1px solid transparent;
  border-radius: $radius;
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s;

  &[data-variant="primary"] {
    background: color(brand);
    color: color(on-brand);

    &:hover {
      background: color(brand-strong);
    }
  }

  &[data-variant="quiet"] {
    border-color: color(line);
    background: transparent;
    color: color(ink);

    &:hover {
      background: color(soft);
    }
  }

  &[data-variant="danger"] {
    background: color(danger);
    color: color(on-danger);
  }

  &:disabled {
    opacity: 0.6;
    cursor: progress;
  }
}
</style>
