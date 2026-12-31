<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { apiClient } from "@/api/client";
import { getErrorStatus } from "@/api/errors";
import type { DomainDetails, SslCertificate } from "@/api/interfaces/domains.responses";
import AddSubdomainForm from "@/components/domains/AddSubdomainForm.vue";
import DomainVerification from "@/components/domains/DomainVerification.vue";
import SubdomainStatistics from "@/components/domains/SubdomainStatistics.vue";
import ExpiryList from "@/components/expiry/ExpiryList.vue";
import ExpirySummary from "@/components/expiry/ExpirySummary.vue";
import BaseButton from "@/components/ui/BaseButton.vue";
import ConfirmDialog from "@/components/ui/ConfirmDialog.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import TextField from "@/components/ui/TextField.vue";
import { usePolling } from "@/composables/usePolling";
import { useRequest } from "@/composables/useRequest";

/** The search is useful only for longer lists */
const SEARCH_THRESHOLD = 8;
const NEW_DOMAIN_TIME = 60 * 1000;

const { id } = useRoute("/domains/[id]").params;
const router = useRouter();
const { isPending, run } = useRequest();

const domain = ref<DomainDetails | null>(null);
const isMissing = ref(false);
const search = ref("");
const deleteDialog = useTemplateRef("deleteDialog");
/** New hostnames can appear some time after all known certificates are checked */
let isSearching = false;

const isChecked = ({ lastCheckedAt }: { lastCheckedAt: string | null }) => !!lastCheckedAt;
const isNew = ({ createdAt }: DomainDetails) => Date.now() - new Date(createdAt).getTime() < NEW_DOMAIN_TIME;

const fetchDomain = async () => {
  await run(async () => {
    try {
      const { data } = await apiClient.get<DomainDetails>(`/domains/${id}`);
      domain.value = data;
    } catch (error) {
      if (getErrorStatus(error) !== 404) throw error;
      isMissing.value = true;
    }
  });
};

const { isPolling, start } = usePolling(
  fetchDomain,
  () =>
    isMissing.value ||
    !!domain.value?.isVerificationPending ||
    (!isSearching &&
      !!domain.value &&
      !isNew(domain.value) &&
      isChecked(domain.value) &&
      domain.value.sslCertificates.every(isChecked))
);

/** Called when there is something new to wait for */
const reload = async () => {
  await fetchDomain();
  start();
};

const refresh = async () => {
  if (await run(() => apiClient.post(`/domains/${id}/refresh`), "Checking the domain and its certificates.")) {
    isSearching = true;
    await reload();
  }
};

onMounted(reload);

const remove = async () => {
  if (await run(() => apiClient.delete(`/domains/${id}`), `${domain.value?.name} deleted.`)) {
    await router.push("/domains");
  }
};

const matching = computed(() => {
  const query = search.value.trim().toLowerCase();
  return (domain.value?.sslCertificates ?? []).filter(({ hostname }) => hostname.includes(query));
});

/** crt.sh returns also old and internal hostnames, which usually do not respond */
const isUnknown = ({ expirationDate, lastCheckedAt, isManual }: SslCertificate) =>
  !expirationDate && !!lastCheckedAt && !isManual;
const unknownCount = computed(() => matching.value.filter(isUnknown).length);
const areUnknownVisible = ref(false);

const certificates = computed(() =>
  matching.value
    .filter((certificate) => areUnknownVisible.value || !isUnknown(certificate))
    .map(({ hostname, lastError, ...certificate }) => ({
      ...certificate,
      name: hostname,
      error: lastError,
      to: `/certificates/${certificate.id}`,
    }))
);

const toggleLabel = computed(() => {
  const action = areUnknownVisible.value ? "Hide" : "Show";
  return `${action} ${unknownCount.value} ${unknownCount.value === 1 ? "hostname" : "hostnames"} without a certificate`;
});
</script>

<template>
  <template v-if="domain">
    <PageHeader :title="domain.name">
      <template #before><RouterLink to="/domains">All domains</RouterLink></template>
      <template #actions>
        <BaseButton v-if="!domain.isVerificationPending" variant="quiet" :loading="isPending" @click="refresh"
          >Check now</BaseButton
        >
        <BaseButton variant="quiet" @click="deleteDialog?.open()">Delete</BaseButton>
      </template>
    </PageHeader>
    <DomainVerification v-if="domain.isVerificationPending" :domain="domain" @verified="reload" />
    <ExpirySummary
      v-else
      :expiration-date="domain.expirationDate"
      :last-checked-at="domain.lastCheckedAt"
      :created-at="domain.createdAt"
      :renewal-date="domain.renewalDate"
    />

    <SubdomainStatistics
      v-if="!domain.isVerificationPending"
      :domain-name="domain.name"
      :certificates="domain.sslCertificates"
    />

    <section v-if="!domain.isVerificationPending">
      <h2>SSL certificates</h2>
      <TextField
        v-if="domain.sslCertificates.length > SEARCH_THRESHOLD"
        v-model="search"
        class="search"
        label="Find a hostname"
        type="search"
      />
      <ExpiryList v-if="certificates.length" :items="certificates" label="SSL certificates" />
      <p v-else-if="search && !unknownCount">No hostname contains “{{ search }}”.</p>
      <p v-else-if="unknownCount">None of the hostnames responded with a certificate.</p>
      <p v-else-if="isPolling">Looking for certificates…</p>
      <p v-else>Certificates have not been checked yet, because the checking service is busy or not running.</p>
      <BaseButton v-if="unknownCount" class="toggle" variant="quiet" @click="areUnknownVisible = !areUnknownVisible">
        {{ toggleLabel }}
      </BaseButton>
      <AddSubdomainForm :domain-id="domain.id" :domain-name="domain.name" @added="reload" />
    </section>

    <ConfirmDialog
      ref="deleteDialog"
      :title="`Delete ${domain.name}?`"
      confirm-label="Delete domain"
      :loading="isPending"
      @confirm="remove"
    >
      <p>Its certificates will be deleted as well, and you will not be notified about them anymore.</p>
    </ConfirmDialog>
  </template>
  <PageHeader v-else-if="isMissing" title="Domain not found">
    <p>It could have been deleted. <RouterLink to="/domains">Go to your domains</RouterLink></p>
  </PageHeader>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

section {
  display: grid;
  gap: space(5);
  margin-top: space(14);
}

.search {
  max-width: 24rem;
}

.toggle {
  justify-self: start;
}
</style>
