<script setup lang="ts">
import { reactive, watchEffect } from "vue";
import { apiClient } from "@/api/client";
import BaseButton from "@/components/ui/BaseButton.vue";
import TextField from "@/components/ui/TextField.vue";
import { useRequest } from "@/composables/useRequest";
import { useUserStore } from "@/stores/user";

const userStore = useUserStore();
const { isPending, run } = useRequest();
const form = reactive({ firstName: "", lastName: "" });

watchEffect(() => {
  form.firstName = userStore.details?.firstName ?? "";
  form.lastName = userStore.details?.lastName ?? "";
});

const save = () =>
  run(async () => {
    const { data } = await apiClient.patch("/users/me", {
      firstName: form.firstName.trim() || null,
      lastName: form.lastName.trim() || null,
    });
    userStore.details = data;
  }, "Profile saved.");
</script>

<template>
  <form @submit.prevent="save">
    <TextField v-model="form.firstName" label="First name" autocomplete="given-name" maxlength="100" />
    <TextField v-model="form.lastName" label="Last name" autocomplete="family-name" maxlength="100" />
    <BaseButton type="submit" :loading="isPending">Save profile</BaseButton>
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
