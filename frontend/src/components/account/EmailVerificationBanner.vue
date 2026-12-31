<script setup lang="ts">
import { apiClient } from "@/api/client";
import BaseButton from "@/components/ui/BaseButton.vue";
import { useRequest } from "@/composables/useRequest";
import { useUserStore } from "@/stores/user";

const userStore = useUserStore();
const { isPending, run } = useRequest();

const resend = () =>
  run(() => apiClient.post("/users/me/verification-email"), "Email sent. The link works for 24 hours.");
</script>

<template>
  <aside v-if="userStore.details && !userStore.details.isEmailVerified" aria-label="Unconfirmed address">
    <p>
      Confirm your email address to get expiration emails. We sent a link to
      <strong>{{ userStore.details.email }}</strong>.
    </p>
    <BaseButton variant="quiet" :loading="isPending" @click="resend">Send it again</BaseButton>
  </aside>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

aside {
  display: flex;
  flex-wrap: wrap;
  gap: space(3) space(6);
  align-items: center;
  justify-content: space-between;
  margin-bottom: space(8);
  padding: space(3) space(4);
  border-radius: $radius;
  background: color(soft);
}

p {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
