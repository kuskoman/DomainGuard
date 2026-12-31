<script setup lang="ts">
import { computed } from "vue";
import { getDaysLeft, getExpiryStatus, getScalePosition, SCALE_MARKS } from "@/utils/expiry";

const { expirationDate } = defineProps<{ expirationDate: string | null }>();

const daysLeft = computed(() => getDaysLeft(expirationDate));
const width = computed(() => `${daysLeft.value === null ? 0 : getScalePosition(daysLeft.value)}%`);
const marks = SCALE_MARKS.map(({ days }) => getScalePosition(days));
</script>

<template>
  <!-- decorative, the same information is always displayed as text -->
  <div class="track" aria-hidden="true" :data-status="getExpiryStatus(daysLeft)">
    <span v-for="mark in marks" :key="mark" class="mark" :style="{ left: `${mark}%` }" />
    <span class="fill" :style="{ width }" />
  </div>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

.track {
  position: relative;
  height: 0.75rem;
  background: color(soft);

  &[data-status="expired"] {
    background: color(danger);
  }

  &[data-status="unknown"] {
    background: none;
    border-block: 1px dashed color(muted);
  }
}

.mark {
  position: absolute;
  inset-block: 0;
  width: 1px;
  background: color(line);
}

.fill {
  position: absolute;
  inset-block: 0;
  left: 0;
  min-width: 3px;
  background: color(brand);

  [data-status="soon"] > & {
    background: color(warn);
  }

  [data-status="critical"] > & {
    background: color(danger);
  }

  [data-status="expired"] > &,
  [data-status="unknown"] > & {
    display: none;
  }
}
</style>
