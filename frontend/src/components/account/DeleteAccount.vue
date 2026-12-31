<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import { useRouter } from "vue-router";
import { apiClient } from "@/api/client";
import { getErrorMessage, getErrorStatus } from "@/api/errors";
import BaseButton from "@/components/ui/BaseButton.vue";
import ConfirmDialog from "@/components/ui/ConfirmDialog.vue";
import TextField from "@/components/ui/TextField.vue";
import { AlertType, useAlertStore } from "@/stores/alerts";
import { useUserStore } from "@/stores/user";
import { rules, validate } from "@/utils/formUtils";

const router = useRouter();
const userStore = useUserStore();
const alertStore = useAlertStore();
const dialog = useTemplateRef("dialog");
const password = ref("");
const error = ref("");
const isPending = ref(false);

const deleteAccount = async () => {
  error.value = validate(password.value, [rules.required]);
  if (error.value) return;

  isPending.value = true;
  try {
    await apiClient.delete("/users/me", { data: { password: password.value } });
    userStore.clearSession();
    alertStore.addAlert(AlertType.Success, "Account deleted.");
    await router.push("/");
  } catch (requestError) {
    // alerts are covered by the dialog, so errors have to be displayed inside
    error.value = getErrorStatus(requestError) === 422 ? "Wrong password." : getErrorMessage(requestError);
  } finally {
    isPending.value = false;
  }
};
</script>

<template>
  <p>Deletes your account with all domains, certificates and notifications. This cannot be undone.</p>
  <BaseButton variant="danger" @click="dialog?.open()">Delete account</BaseButton>
  <ConfirmDialog
    ref="dialog"
    title="Delete your account?"
    confirm-label="Delete permanently"
    :loading="isPending"
    @confirm="deleteAccount"
  >
    <TextField
      v-model="password"
      label="Confirm with your password"
      type="password"
      autocomplete="current-password"
      :error="error"
    />
  </ConfirmDialog>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

p {
  margin-bottom: space(4);
}
</style>
