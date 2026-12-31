<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { formatDate } from "@/utils/dates";
import { byExpirationDate, formatDaysLeft, formatPendingCheck, getDaysLeft, getExpiryStatus } from "@/utils/expiry";
import ExpiryBar from "./ExpiryBar.vue";
import ExpiryScale from "./ExpiryScale.vue";

export interface ExpiryItem {
  id: string;
  name: string;
  expirationDate: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
  /** The domain is not checked until its ownership is verified */
  isVerificationPending?: boolean;
  /** Why the last check failed */
  error?: string | null;
  to?: string;
}

defineSlots<{ details?: (props: { id: string }) => unknown }>();
const { items, label } = defineProps<{ items: ExpiryItem[]; label: string }>();

const getDetails = ({ expirationDate, lastCheckedAt, createdAt, error, isVerificationPending }: ExpiryItem) => {
  if (isVerificationPending) return "Verify that you own it";
  if (error) return error;
  if (expirationDate) return formatDate(expirationDate);
  return lastCheckedAt ? "No expiration date found" : formatPendingCheck(createdAt);
};

const rows = computed(() =>
  [...items].sort(byExpirationDate).map((item) => {
    const daysLeft = getDaysLeft(item.expirationDate);
    return {
      ...item,
      status: getExpiryStatus(daysLeft),
      daysLeft: formatDaysLeft(daysLeft),
      details: getDetails(item),
    };
  })
);
</script>

<template>
  <div>
    <div class="row head">
      <ExpiryScale class="bar" />
    </div>
    <ul :aria-label="label">
      <li v-for="item in rows" :key="item.id" class="row">
        <component :is="item.to ? RouterLink : 'span'" :to="item.to" class="name">{{ item.name }}</component>
        <ExpiryBar class="bar" :expiration-date="item.expirationDate" />
        <div class="time">
          <strong :data-status="item.status">{{ item.daysLeft }}</strong>
          <span>{{ item.details }}</span>
        </div>
        <div v-if="$slots.details" class="details"><slot :id="item.id" name="details" /></div>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

ul {
  @include ruled-list;

  border-top: 2px solid color(ink);
}

.row {
  position: relative;
  display: grid;
  grid-template-areas: "name bar time";
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr) 11rem;
  gap: space(1) space(6);
  align-items: center;

  @include until(phone) {
    grid-template-areas:
      "name time"
      "bar bar";
    grid-template-columns: minmax(0, 1fr) auto;
    gap: space(3);
  }
}

li {
  padding-block: space(4);

  &:has(a:hover) {
    background: linear-gradient(color(soft) 0 0) center / calc(100% + #{space(4)}) 100% no-repeat;
  }
}

.name {
  @include hostname;

  grid-area: name;
  color: color(ink);
  font-size: 1.0625rem;
  text-decoration: none;

  // makes the whole row clickable
  &:any-link::after {
    position: absolute;
    inset: 0;
    content: "";
  }
}

.bar {
  grid-area: bar;
}

.details {
  grid-column: 1 / -1;
}

.time {
  display: grid;
  grid-area: time;
  text-align: right;

  strong {
    @include title;
    @include status-text;

    font-size: 1.375rem;
    font-variant-numeric: tabular-nums;
  }

  span {
    color: color(muted);
    font-size: 0.875rem;
  }
}
</style>
