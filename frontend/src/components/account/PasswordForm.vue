<script setup lang="ts">
import { reactive } from "vue";
import { apiClient } from "@/api/client";
import { getErrorStatus } from "@/api/errors";
import BaseButton from "@/components/ui/BaseButton.vue";
import TextField from "@/components/ui/TextField.vue";
import { useRequest } from "@/composables/useRequest";
import { rules, validate } from "@/utils/formUtils";

const emit = defineEmits<{ changed: [] }>();

const { isPending, run } = useRequest();
const form = reactive({ currentPassword: "", newPassword: "" });
const errors = reactive({ currentPassword: "", newPassword: "" });

const save = async () => {
  errors.currentPassword = validate(form.currentPassword, [rules.required]);
  errors.newPassword = validate(form.newPassword, [rules.newPassword]);
  if (errors.currentPassword || errors.newPassword) return;

  await run(async () => {
    try {
      await apiClient.patch("/users/me/password", form);
    } catch (error) {
      if (getErrorStatus(error) === 422) errors.currentPassword = "This is not your current password.";
      throw error;
    }
    Object.assign(form, { currentPassword: "", newPassword: "" });
    emit("changed");
  }, "Password changed. Other devices were logged out.");
};
</script>

<template>
  <form novalidate @submit.prevent="save">
    <TextField
      v-model="form.currentPassword"
      label="Current password"
      type="password"
      autocomplete="current-password"
      :error="errors.currentPassword"
    />
    <TextField
      v-model="form.newPassword"
      label="New password"
      type="password"
      autocomplete="new-password"
      hint="At least 8 characters. Your other devices will be logged out."
      :error="errors.newPassword"
    />
    <BaseButton type="submit" :loading="isPending">Change password</BaseButton>
  </form>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

form {
  display: grid;
  gap: space(4);
  justify-items: start;
}

.field {
  width: 100%;
}
</style>
