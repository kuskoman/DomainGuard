<script setup lang="ts">
import { ref } from "vue";
import { RouterLink } from "vue-router";
import { apiClient } from "@/api/client";
import BaseButton from "@/components/ui/BaseButton.vue";
import TextField from "@/components/ui/TextField.vue";
import { useRequest } from "@/composables/useRequest";
import { rules, validate } from "@/utils/formUtils";

definePage({ meta: { public: true } });

const { isPending, run } = useRequest();
const email = ref("");
const error = ref("");
const isSent = ref(false);

const submit = async () => {
  error.value = validate(email.value, [rules.required, rules.email]);
  if (error.value) return;
  isSent.value = await run(() => apiClient.post("/auth/forgot-password", { email: email.value }));
};
</script>

<template>
  <form novalidate @submit.prevent="submit">
    <h1>Reset your password</h1>
    <p v-if="isSent" role="status">
      If {{ email }} has an account, we sent a link to it. The link works for an hour. Check the spam folder if you
      cannot find it.
    </p>
    <template v-else>
      <TextField v-model="email" label="Email" type="email" autocomplete="email" :error="error" />
      <BaseButton type="submit" :loading="isPending">Send a link</BaseButton>
    </template>
    <p><RouterLink to="/user/login">Back to login</RouterLink></p>
  </form>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

form {
  @include page-form;
}
</style>
