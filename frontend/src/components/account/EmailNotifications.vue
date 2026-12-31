<script setup lang="ts">
import { computed } from "vue";
import { apiClient } from "@/api/client";
import { useRequest } from "@/composables/useRequest";
import { useUserStore } from "@/stores/user";

const userStore = useUserStore();
const { isPending, run } = useRequest();

const isEnabled = computed(() => !!userStore.details?.emailNotifications);

const toggle = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const isSaved = await run(async () => {
    const { data } = await apiClient.patch("/users/me", { emailNotifications: input.checked });
    userStore.details = data;
  }, "Notification settings saved.");
  if (!isSaved) input.checked = isEnabled.value;
};
</script>

<template>
  <label>
    <input type="checkbox" :checked="isEnabled" :disabled="isPending" @change="toggle" />
    Email me when a domain or a certificate is about to expire
  </label>
  <p v-if="!userStore.details?.isEmailVerified">Emails are sent only after you confirm your address.</p>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

label {
  display: flex;
  gap: space(3);
  align-items: baseline;
}

input {
  @include focus-ring;

  flex: none;
  width: 1.125rem;
  height: 1.125rem;
  accent-color: color(brand);
  transform: translateY(0.15rem);
}

p {
  color: color(muted);
}
</style>
