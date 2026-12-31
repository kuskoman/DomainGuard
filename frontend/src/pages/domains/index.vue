<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { apiClient } from "@/api/client";
import type { Domain } from "@/api/interfaces/domains.responses";
import AddDomainForm from "@/components/domains/AddDomainForm.vue";
import ExpiryList from "@/components/expiry/ExpiryList.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import { usePolling } from "@/composables/usePolling";
import { useRequest } from "@/composables/useRequest";
import { getDaysLeft, SOON_DAYS } from "@/utils/expiry";

const { run } = useRequest();
const domains = ref<Domain[] | null>(null);

const fetchDomains = async () => {
  await run(async () => {
    const { data } = await apiClient.get<Domain[]>("/domains");
    domains.value = data;
  });
};

const { start } = usePolling(
  fetchDomains,
  () => !!domains.value?.every(({ lastCheckedAt, isVerificationPending }) => lastCheckedAt || isVerificationPending)
);

const reload = async () => {
  await fetchDomains();
  start();
};

onMounted(reload);

const items = computed(() => (domains.value ?? []).map((domain) => ({ ...domain, to: `/domains/${domain.id}` })));

const summary = computed(() => {
  const count = items.value.filter(({ expirationDate }) => {
    const daysLeft = getDaysLeft(expirationDate);
    return daysLeft !== null && daysLeft < SOON_DAYS;
  }).length;

  if (count === 0) return `Nothing expires in the next ${SOON_DAYS} days.`;
  return `${count} ${count === 1 ? "domain needs" : "domains need"} attention in the next ${SOON_DAYS} days.`;
});
</script>

<template>
  <PageHeader title="Domains">
    <p v-if="items.length">{{ summary }}</p>
  </PageHeader>
  <AddDomainForm @added="reload" />
  <ExpiryList v-if="items.length" :items="items" label="Domains" />
  <p v-else-if="domains">No domains yet. Add the first one above, its certificates will be found automatically.</p>
</template>
