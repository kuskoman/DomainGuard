<script setup lang="ts">
import { computed } from "vue";
import type { DomainListItem } from "@/api/interfaces/domains.responses";
import { getSubdomainStatistics } from "@/utils/subdomainStatistics";

const { certificates } = defineProps<{ certificates: DomainListItem["sslCertificates"] }>();

const groups = computed(() => getSubdomainStatistics(certificates).filter(({ count }) => count));
</script>

<template>
  <p v-if="groups.length">
    <span>Certificates:</span>
    <span v-for="{ status, label, count } in groups" :key="status" class="count" :data-status="status">
      {{ count }} {{ label.toLowerCase() }}
    </span>
  </p>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

p {
  display: flex;
  flex-wrap: wrap;
  max-width: none;
  gap: space(1) space(4);
  margin: 0;
  color: color(muted);
  font-size: 0.875rem;
}

.count {
  @include certificate-status-fill;

  display: inline-flex;
  gap: space(2);
  align-items: center;

  &::before {
    width: 0.625rem;
    height: 0.625rem;
    background: var(--fill);
    content: "";
  }
}
</style>
