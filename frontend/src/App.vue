<script setup lang="ts">
import { RouterView } from "vue-router";
import AppHeader from "@/components/layout/AppHeader.vue";
import EmailVerificationBanner from "@/components/account/EmailVerificationBanner.vue";
import AlertsBar from "@/components/ui/AlertsBar.vue";
</script>

<template>
  <AppHeader />
  <main class="page">
    <EmailVerificationBanner />
    <RouterView />
  </main>
  <AlertsBar />
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

.page {
  @include page-gutter;

  padding-block: space(10) space(20);

  @include until(phone) {
    padding-block: space(6) space(16);
  }
}
</style>
