<script setup lang="ts">
import BaseButton from "@/components/ui/BaseButton.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import { useRequest } from "@/composables/useRequest";
import { useNotificationsStore } from "@/stores/notifications";
import { formatRelative } from "@/utils/dates";

const store = useNotificationsStore();
const { run } = useRequest();
</script>

<template>
  <PageHeader title="Notifications">
    <template #actions>
      <BaseButton v-if="store.unreadCount" variant="quiet" @click="run(() => store.markAllAsRead())">
        Mark all as read
      </BaseButton>
    </template>
  </PageHeader>
  <ul v-if="store.notifications.length" aria-label="Notifications">
    <li
      v-for="{ id, message, status, createdAt } in store.notifications"
      :key="id"
      :class="{ unread: status === 'UNREAD' }"
    >
      <p>{{ message }}</p>
      <time :datetime="createdAt">{{ formatRelative(createdAt) }}</time>
      <BaseButton v-if="status === 'UNREAD'" variant="quiet" @click="run(() => store.markAsRead(id))">
        Mark as read
      </BaseButton>
    </li>
  </ul>
  <p v-else>
    Nothing here. You will be notified 30 days before a domain expires, and 7 days before a certificate does.
  </p>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

ul {
  @include ruled-list;

  border-top: 2px solid color(ink);
}

li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 9rem;
  gap: space(1) space(6);
  align-items: center;
  min-height: 4.75rem;
  padding-block: space(4);

  @include until(phone) {
    grid-template-columns: minmax(0, 1fr);
    gap: space(3);
  }
}

p {
  overflow-wrap: anywhere;
}

.unread p {
  font-weight: 600;
}

time {
  color: color(muted);
  font-size: 0.875rem;
}
</style>
