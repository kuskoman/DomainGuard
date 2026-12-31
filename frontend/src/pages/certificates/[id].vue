<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { apiClient } from "@/api/client";
import { getErrorStatus } from "@/api/errors";
import type { SslCertificate } from "@/api/interfaces/domains.responses";
import ExpirySummary from "@/components/expiry/ExpirySummary.vue";
import BaseButton from "@/components/ui/BaseButton.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import { usePolling } from "@/composables/usePolling";
import { useRequest } from "@/composables/useRequest";

const { id } = useRoute("/certificates/[id]").params;
const { isPending, run } = useRequest();

const certificate = ref<SslCertificate | null>(null);
const isMissing = ref(false);
let previousCheck: string | null = null;

const fetchCertificate = async () => {
  await run(async () => {
    try {
      const { data } = await apiClient.get<SslCertificate>(`/certificates/${id}`);
      certificate.value = data;
    } catch (error) {
      if (getErrorStatus(error) !== 404) throw error;
      isMissing.value = true;
    }
  });
};

const { start } = usePolling(
  fetchCertificate,
  () => isMissing.value || (certificate.value?.lastCheckedAt ?? null) !== previousCheck
);

onMounted(async () => {
  await fetchCertificate();
  start();
});

const refresh = async () => {
  previousCheck = certificate.value?.lastCheckedAt ?? null;
  if (await run(() => apiClient.post(`/certificates/${id}/refresh`), "Checking the certificate.")) {
    start();
  }
};
</script>

<template>
  <template v-if="certificate">
    <PageHeader :title="certificate.hostname">
      <template #before><RouterLink to="/domains">All domains</RouterLink></template>
      <template #actions>
        <BaseButton variant="quiet" :loading="isPending" @click="refresh">Check now</BaseButton>
      </template>
    </PageHeader>
    <ExpirySummary
      :expiration-date="certificate.expirationDate"
      :last-checked-at="certificate.lastCheckedAt"
      :created-at="certificate.createdAt"
      :error="certificate.lastError"
    />
  </template>
  <PageHeader v-else-if="isMissing" title="Certificate not found">
    <p>It could have been deleted. <RouterLink to="/domains">Go to your domains</RouterLink></p>
  </PageHeader>
</template>
