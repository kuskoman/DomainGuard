<script setup lang="ts">
import { getScalePosition, SCALE_MARKS } from "@/utils/expiry";
</script>

<template>
  <div class="scale" aria-hidden="true">
    <span>Today</span>
    <span v-for="{ days, label } in SCALE_MARKS" :key="days" :style="{ left: `${getScalePosition(days)}%` }">
      {{ label }}
    </span>
  </div>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

.scale {
  position: relative;
  height: 1.5rem;
  color: color(muted);
  font-size: 0.8125rem;

  span {
    position: absolute;
    white-space: nowrap;
    transform: translateX(-50%);

    &:first-child {
      transform: none;

      // no space for it next to the first mark
      @include until(phone) {
        display: none;
      }
    }

    &:last-child {
      transform: translateX(-100%);
    }
  }
}
</style>
