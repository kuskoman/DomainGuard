<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import { apiClient } from "@/api/client";
import type { AdminDomain } from "@/api/interfaces/admin.responses";
import AdminLayout from "@/components/admin/AdminLayout.vue";
import BaseButton from "@/components/ui/BaseButton.vue";
import ConfirmDialog from "@/components/ui/ConfirmDialog.vue";
import PageNavigation from "@/components/ui/PageNavigation.vue";
import TextField from "@/components/ui/TextField.vue";
import { useAdminList } from "@/composables/useAdminList";
import { useRequest } from "@/composables/useRequest";
import { formatDaysLeft, getDaysLeft, getExpiryStatus } from "@/utils/expiry";

const { isPending, run } = useRequest();
const { items, total, page, search, isLoaded, limit, fetchItems } = useAdminList<AdminDomain>("/admin/domains");
const deleteDialog = useTemplateRef("deleteDialog");
const selected = ref<AdminDomain | null>(null);

const refresh = async ({ id, name }: AdminDomain) => {
  await run(() => apiClient.post(`/admin/domains/${id}/refresh`), `${name} checked, its certificates are queued.`);
  await fetchItems();
};

const askToDelete = (domain: AdminDomain) => {
  selected.value = domain;
  deleteDialog.value?.open();
};

const remove = async () => {
  if (!selected.value) return;
  const { id, name } = selected.value;
  await run(() => apiClient.delete(`/admin/domains/${id}`), `${name} deleted.`);
  deleteDialog.value?.close();
  await fetchItems();
};
</script>

<template>
  <AdminLayout title="Domains of all users">
    <TextField v-model="search" class="search" label="Search by domain or owner" type="search" />
    <table v-if="items.length">
      <thead>
        <tr>
          <th>Domain</th>
          <th>Owner</th>
          <th>Expires in</th>
          <th>Certificates</th>
          <th><span class="visually-hidden">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="domain in items" :key="domain.id">
          <td class="name" data-label="Domain">{{ domain.name }}</td>
          <td class="owner" data-label="Owner">{{ domain.user.email }}</td>
          <td class="expiry" data-label="Expires in" :data-status="getExpiryStatus(getDaysLeft(domain.expirationDate))">
            {{ formatDaysLeft(getDaysLeft(domain.expirationDate)) }}
          </td>
          <td data-label="Certificates">{{ domain.certificates }}</td>
          <td class="actions">
            <BaseButton variant="quiet" :loading="isPending" @click="refresh(domain)">Check now</BaseButton>
            <BaseButton variant="quiet" @click="askToDelete(domain)">Delete</BaseButton>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else-if="isLoaded">No domains found.</p>
    <PageNavigation v-model="page" :total="total" :limit="limit" />

    <ConfirmDialog
      ref="deleteDialog"
      :title="`Delete ${selected?.name}?`"
      confirm-label="Delete domain"
      :loading="isPending"
      @confirm="remove"
    >
      <p>{{ selected?.user.email }} will not be notified about it anymore.</p>
    </ConfirmDialog>
  </AdminLayout>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

.search {
  max-width: 24rem;
  margin-bottom: space(6);
}

table {
  @include data-table;
}

.name {
  @include hostname;
}

.owner {
  overflow-wrap: anywhere;
}

.expiry {
  @include status-text;

  font-weight: 600;
  white-space: nowrap;
}

td.actions {
  text-align: right;
  white-space: nowrap;

  > * + * {
    margin-left: space(2);
  }
}
</style>
