<script setup lang="ts">
import { computed } from "vue";
import { formatDate, formatRelative } from "@/utils/dates";
import { formatDaysLeft, formatPendingCheck, getDaysLeft, getExpiryStatus } from "@/utils/expiry";
import ExpiryBar from "./ExpiryBar.vue";
import ExpiryScale from "./ExpiryScale.vue";

const {
  expirationDate,
  lastCheckedAt,
  createdAt,
  renewalDate = null,
  error = null,
} = defineProps<{
  expirationDate: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
  renewalDate?: string | null;
  error?: string | null;
}>();

const daysLeft = computed(() => getDaysLeft(expirationDate));
</script>

<template>
  <div class="summary">
    <strong :data-status="getExpiryStatus(daysLeft)">{{ formatDaysLeft(daysLeft) }}</strong>
    <div>
      <ExpiryScale />
      <ExpiryBar :expiration-date="expirationDate" />
    </div>
    <p v-if="error" class="error">The last check failed: {{ error }}.</p>
    <dl>
      <div>
        <dt>Expires</dt>
        <dd>{{ expirationDate ? formatDate(expirationDate) : "Unknown" }}</dd>
      </div>
      <div v-if="renewalDate">
        <dt>Renewal</dt>
        <dd>{{ formatDate(renewalDate) }}</dd>
      </div>
      <div>
        <dt>Last checked</dt>
        <dd>{{ lastCheckedAt ? formatRelative(lastCheckedAt) : formatPendingCheck(createdAt) }}</dd>
      </div>
    </dl>
  </div>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

.summary {
  display: grid;
  gap: space(5);
}

strong {
  @include title;
  @include status-text;

  font-size: clamp(3rem, 2rem + 5vw, 5.5rem);
  line-height: 1;
}

.error {
  color: color(danger-text);
}

dl {
  display: flex;
  flex-wrap: wrap;
  gap: space(3) space(12);
  margin: 0;
}

dt {
  color: color(muted);
  font-size: 0.875rem;
}

dd {
  margin: 0;
  font-weight: 600;
}
</style>
