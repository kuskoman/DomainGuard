<script setup lang="ts">
import { RouterLink } from "vue-router";
import { apiClient } from "@/api/client";
import type { AuthLoginResponse } from "@/api/interfaces/auth.responses";
import AuthForm from "@/components/auth/AuthForm.vue";
import { rules } from "@/utils/formUtils";

definePage({ meta: { public: true } });

const logIn = async (credentials: { email: string; password: string }) => {
  const { data } = await apiClient.post<AuthLoginResponse>("/auth/login", credentials);
  return data.accessToken;
};
</script>

<template>
  <AuthForm
    title="Log in"
    submit-label="Log in"
    :password-rule="rules.required"
    password-autocomplete="current-password"
    :authenticate="logIn"
  >
    <template #help><RouterLink to="/user/forgot-password">Forgot your password?</RouterLink></template>
    No account yet? <RouterLink to="/user/register">Sign up</RouterLink>
  </AuthForm>
</template>
