<script setup lang="ts">
import { reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getErrorMessage } from "@/api/errors";
import BaseButton from "@/components/ui/BaseButton.vue";
import TextField from "@/components/ui/TextField.vue";
import { useUserStore } from "@/stores/user";
import { rules, validate, type Rule } from "@/utils/formUtils";

const {
  title,
  submitLabel,
  passwordRule,
  passwordHint = "",
  passwordAutocomplete,
  authenticate,
} = defineProps<{
  title: string;
  submitLabel: string;
  passwordRule: Rule;
  passwordHint?: string;
  passwordAutocomplete: "current-password" | "new-password";
  /** Sends credentials and returns an access token */
  authenticate: (credentials: { email: string; password: string }) => Promise<string>;
}>();

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();

const form = reactive({ email: "", password: "" });
const errors = reactive({ email: "", password: "" });
const submitError = ref("");
const isPending = ref(false);

const submit = async () => {
  submitError.value = "";
  errors.email = validate(form.email, [rules.required, rules.email]);
  errors.password = validate(form.password, [passwordRule]);
  if (errors.email || errors.password) return;

  isPending.value = true;
  try {
    await userStore.logIn(await authenticate({ ...form }));
    const { redirect } = route.query;
    await router.push(typeof redirect === "string" && redirect.startsWith("/") ? redirect : "/domains");
  } catch (error) {
    submitError.value = getErrorMessage(error);
  } finally {
    isPending.value = false;
  }
};
</script>

<template>
  <form novalidate @submit.prevent="submit">
    <h1>{{ title }}</h1>
    <TextField v-model="form.email" label="Email" type="email" autocomplete="email" :error="errors.email" />
    <TextField
      v-model="form.password"
      label="Password"
      type="password"
      :autocomplete="passwordAutocomplete"
      :error="errors.password"
      :hint="passwordHint"
    />
    <p v-if="submitError" class="error" role="alert">{{ submitError }}</p>
    <BaseButton type="submit" :loading="isPending">{{ submitLabel }}</BaseButton>
    <p><slot /></p>
  </form>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

form {
  display: grid;
  gap: space(5);
  max-width: 24rem;
  margin: space(6) auto 0;
}

.error {
  color: color(danger-text);
  font-weight: 600;
}
</style>
