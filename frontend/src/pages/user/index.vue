<script setup lang="ts">
import { useTemplateRef } from "vue";
import AccountSection from "@/components/account/AccountSection.vue";
import DeleteAccount from "@/components/account/DeleteAccount.vue";
import EmailNotifications from "@/components/account/EmailNotifications.vue";
import PasswordForm from "@/components/account/PasswordForm.vue";
import ProfileForm from "@/components/account/ProfileForm.vue";
import SessionsList from "@/components/account/SessionsList.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import { useUserStore } from "@/stores/user";

const userStore = useUserStore();
const sessionsList = useTemplateRef("sessionsList");
</script>

<template>
  <PageHeader title="Account">
    <p>{{ userStore.details?.email }}</p>
  </PageHeader>
  <!-- data loaded later would overwrite values typed by the user -->
  <AccountSection v-if="userStore.details" title="Profile"><ProfileForm /></AccountSection>
  <AccountSection v-if="userStore.details" title="Notifications"><EmailNotifications /></AccountSection>
  <AccountSection title="Password"><PasswordForm @changed="sessionsList?.fetchSessions()" /></AccountSection>
  <AccountSection title="Where you are logged in"><SessionsList ref="sessionsList" /></AccountSection>
  <AccountSection title="Delete account"><DeleteAccount /></AccountSection>
</template>
