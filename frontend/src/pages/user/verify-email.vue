<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { apiClient } from "@/api/client";
import { getErrorMessage } from "@/api/errors";
import PageHeader from "@/components/ui/PageHeader.vue";
import { useEmailToken } from "@/composables/useEmailToken";
import { useUserStore } from "@/stores/user";

definePage({ meta: { public: true } });

const userStore = useUserStore();
const token = useEmailToken();
const isVerified = ref(false);
const error = ref(token ? "" : "This link is incomplete");

onMounted(async () => {
  if (!token) return;
  try {
    await apiClient.post("/auth/verify-email", { token });
    isVerified.value = true;
    if (userStore.isLoggedIn) await userStore.fetchDetails().catch(() => undefined);
  } catch (requestError) {
    error.value = getErrorMessage(requestError);
  }
});
</script>

<template>
  <PageHeader v-if="isVerified" title="Email confirmed">
    <p>We will email you before your domains and certificates expire.</p>
    <p><RouterLink to="/domains">Go to your domains</RouterLink></p>
  </PageHeader>
  <PageHeader v-else-if="error" title="Email not confirmed">
    <p role="alert">{{ error }}. You can send a new link after you log in.</p>
    <p><RouterLink to="/domains">Go to your domains</RouterLink></p>
  </PageHeader>
  <PageHeader v-else title="Confirming your email…" />
</template>
