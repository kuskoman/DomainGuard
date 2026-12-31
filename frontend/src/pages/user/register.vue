<script setup lang="ts">
import { RouterLink } from "vue-router";
import { apiClient } from "@/api/client";
import type { UserRegisterResponse } from "@/api/interfaces/users.responses";
import AuthForm from "@/components/auth/AuthForm.vue";
import { rules } from "@/utils/formUtils";

definePage({ meta: { public: true } });

const register = async (credentials: { email: string; password: string }) => {
  const { data } = await apiClient.post<UserRegisterResponse>("/users/register", credentials);
  return data.accessToken;
};
</script>

<template>
  <AuthForm
    title="Sign up"
    submit-label="Create account"
    :password-rule="rules.newPassword"
    password-hint="At least 8 characters"
    password-autocomplete="new-password"
    :authenticate="register"
  >
    Already have an account? <RouterLink to="/user/login">Log in</RouterLink>
  </AuthForm>
</template>
