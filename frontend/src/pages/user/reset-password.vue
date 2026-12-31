<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { apiClient } from "@/api/client";
import { getErrorMessage } from "@/api/errors";
import BaseButton from "@/components/ui/BaseButton.vue";
import TextField from "@/components/ui/TextField.vue";
import { useEmailToken } from "@/composables/useEmailToken";
import { AlertType, useAlertStore } from "@/stores/alerts";
import { useUserStore } from "@/stores/user";
import { rules, validate } from "@/utils/formUtils";

definePage({ meta: { public: true } });

const router = useRouter();
const alertStore = useAlertStore();
const userStore = useUserStore();
const token = useEmailToken();

const password = ref("");
const error = ref("");
const submitError = ref(token ? "" : "This link is incomplete.");
const isPending = ref(false);

const submit = async () => {
  submitError.value = "";
  error.value = validate(password.value, [rules.newPassword]);
  if (error.value) return;

  isPending.value = true;
  try {
    await apiClient.post("/auth/reset-password", { token, password: password.value });
    // all sessions were removed, including the one in this browser
    userStore.clearSession();
    alertStore.addAlert(AlertType.Success, "Password changed. Log in with the new one.");
    await router.push("/user/login");
  } catch (requestError) {
    submitError.value = getErrorMessage(requestError);
  } finally {
    isPending.value = false;
  }
};
</script>

<template>
  <form novalidate @submit.prevent="submit">
    <h1>Set a new password</h1>
    <template v-if="token">
      <TextField
        v-model="password"
        label="New password"
        type="password"
        autocomplete="new-password"
        hint="At least 8 characters"
        :error="error"
      />
      <BaseButton type="submit" :loading="isPending">Change password</BaseButton>
    </template>
    <p v-if="submitError" role="alert">
      {{ submitError }} <RouterLink to="/user/forgot-password">Send a new link</RouterLink>
    </p>
  </form>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

form {
  @include page-form;
}
</style>
