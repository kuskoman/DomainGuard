<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { apiClient } from "@/api/client";
import type { AdminQueue, AdminStats } from "@/api/interfaces/admin.responses";
import AdminLayout from "@/components/admin/AdminLayout.vue";
import BaseButton from "@/components/ui/BaseButton.vue";
import { useRequest } from "@/composables/useRequest";
import { formatRelative } from "@/utils/dates";

const QUEUE_REFRESH_INTERVAL = 5000;

const { isPending, run } = useRequest();
const stats = ref<AdminStats | null>(null);
const queue = ref<AdminQueue | null>(null);
let interval: ReturnType<typeof setInterval> | undefined;

const fetchQueue = async () => {
  const { data } = await apiClient.get<AdminQueue>("/admin/queue");
  queue.value = data;
};

const retry = () =>
  run(async () => {
    await apiClient.post("/admin/queue/retry");
    await fetchQueue();
  }, "Failed jobs were queued again.");

onMounted(async () => {
  await run(async () => {
    const [{ data }] = await Promise.all([apiClient.get<AdminStats>("/admin/stats"), fetchQueue()]);
    stats.value = data;
  });
  interval = setInterval(() => fetchQueue().catch(() => undefined), QUEUE_REFRESH_INTERVAL);
});
onUnmounted(() => clearInterval(interval));

const statRows = computed(() =>
  stats.value
    ? [
        { label: "Users", value: stats.value.users },
        { label: "Domains", value: stats.value.domains },
        { label: "Certificates", value: stats.value.certificates },
        { label: "Domains expiring in 30 days", value: stats.value.expiringDomains },
        { label: "Certificates expiring in 7 days", value: stats.value.expiringCertificates },
        { label: "Unreachable hosts", value: stats.value.unreachableCertificates },
      ]
    : []
);

const workerStatus = computed(() => {
  const workers = queue.value?.workers ?? 0;
  if (workers === 0) return "No worker is running, certificates are not being checked.";
  return `${workers} ${workers === 1 ? "worker is" : "workers are"} running.`;
});
</script>

<template>
  <AdminLayout title="Overview">
    <dl v-if="stats">
      <div v-for="{ label, value } in statRows" :key="label">
        <dt>{{ label }}</dt>
        <dd>{{ value }}</dd>
      </div>
    </dl>

    <section v-if="queue">
      <h2>SSL checks</h2>
      <p :class="{ warning: !queue.workers }">{{ workerStatus }}</p>
      <p>
        {{ queue.counts.active }} active, {{ queue.counts.waiting }} waiting, {{ queue.counts.delayed }} delayed,
        {{ queue.counts.failed }} failed
      </p>
      <template v-if="queue.failedJobs.length">
        <table>
          <caption class="visually-hidden">
            Failed jobs
          </caption>
          <thead>
            <tr>
              <th>Job</th>
              <th>Reason</th>
              <th>Failed</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="{ id, name, failedReason, failedAt } in queue.failedJobs" :key="id">
              <td data-label="Job">{{ name }}</td>
              <td data-label="Reason">{{ failedReason }}</td>
              <td data-label="Failed">{{ failedAt ? formatRelative(failedAt) : "" }}</td>
            </tr>
          </tbody>
        </table>
        <BaseButton variant="quiet" :loading="isPending" @click="retry">Retry failed jobs</BaseButton>
      </template>
    </section>
  </AdminLayout>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: space(12);
  margin: 0;
  border-top: 2px solid color(ink);

  @include until(phone) {
    grid-template-columns: minmax(0, 1fr);
  }

  div {
    display: flex;
    gap: space(4);
    align-items: baseline;
    justify-content: space-between;
    padding-block: space(3);
    border-bottom: 1px solid color(line);
  }
}

dd {
  @include title;

  margin: 0;
  font-size: 1.375rem;
  font-variant-numeric: tabular-nums;
}

section {
  display: grid;
  gap: space(3);
  justify-items: start;
  margin-top: space(12);
}

.warning {
  color: color(danger-text);
  font-weight: 600;
}

table {
  @include data-table;
}
</style>
