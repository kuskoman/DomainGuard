<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { apiClient } from "@/api/client";
import type { SessionResponse } from "@/api/interfaces/users.responses";
import BaseButton from "@/components/ui/BaseButton.vue";
import { useRequest } from "@/composables/useRequest";
import { useUserStore } from "@/stores/user";
import { formatDate, formatRelative } from "@/utils/dates";

const router = useRouter();
const userStore = useUserStore();
const { isPending, run } = useRequest();
const sessions = ref<SessionResponse[]>([]);

const fetchSessions = () =>
  run(async () => {
    const { data } = await apiClient.get<SessionResponse[]>("/sessions/all");
    sessions.value = data.reverse();
  });

const logOutSession = async (sessionId: string) => {
  await run(() => apiClient.delete(`/sessions/${sessionId}`), "Session logged out.");
  await fetchSessions();
};

const logOutEverywhere = async () => {
  if (await run(() => apiClient.delete("/sessions/all"))) {
    userStore.clearSession();
    await router.push("/user/login");
  }
};

onMounted(fetchSessions);
defineExpose({ fetchSessions });
</script>

<template>
  <ul aria-label="Sessions">
    <li v-for="{ sessionId, createdAt } in sessions" :key="sessionId">
      <span>
        Logged in {{ formatRelative(createdAt) }}
        <small>{{ formatDate(createdAt) }}</small>
      </span>
      <strong v-if="sessionId === userStore.currentSessionId">This device</strong>
      <BaseButton v-else variant="quiet" @click="logOutSession(sessionId)">Log out</BaseButton>
    </li>
  </ul>
  <BaseButton variant="quiet" :loading="isPending" @click="logOutEverywhere">Log out everywhere</BaseButton>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

ul {
  @include ruled-list;

  margin-bottom: space(4);
}

li {
  display: flex;
  gap: space(4);
  align-items: center;
  justify-content: space-between;
  min-height: 4rem;
}

small {
  display: block;
  color: color(muted);
  font-size: 0.875rem;
}
</style>
