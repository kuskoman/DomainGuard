<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import { apiClient } from "@/api/client";
import type { AdminUser } from "@/api/interfaces/admin.responses";
import AdminLayout from "@/components/admin/AdminLayout.vue";
import BaseButton from "@/components/ui/BaseButton.vue";
import ConfirmDialog from "@/components/ui/ConfirmDialog.vue";
import PageNavigation from "@/components/ui/PageNavigation.vue";
import TextField from "@/components/ui/TextField.vue";
import { useAdminList } from "@/composables/useAdminList";
import { useRequest } from "@/composables/useRequest";
import { useUserStore } from "@/stores/user";
import { formatDate } from "@/utils/dates";

const userStore = useUserStore();
const { isPending, run } = useRequest();
const { items, total, page, search, isLoaded, limit, fetchItems } = useAdminList<AdminUser>("/admin/users");
const deleteDialog = useTemplateRef("deleteDialog");
const selected = ref<AdminUser | null>(null);

const toggleRole = async ({ id, email, role }: AdminUser) => {
  const newRole = role === "ADMIN" ? "USER" : "ADMIN";
  const message = newRole === "ADMIN" ? `${email} is an admin now.` : `${email} is not an admin anymore.`;
  await run(() => apiClient.patch(`/admin/users/${id}/role`, { role: newRole }), message);
  await fetchItems();
};

const askToDelete = (user: AdminUser) => {
  selected.value = user;
  deleteDialog.value?.open();
};

const remove = async () => {
  if (!selected.value) return;
  const { id, email } = selected.value;
  await run(() => apiClient.delete(`/admin/users/${id}`), `${email} deleted.`);
  deleteDialog.value?.close();
  await fetchItems();
};
</script>

<template>
  <AdminLayout title="Users">
    <TextField v-model="search" class="search" label="Search by email" type="search" />
    <table v-if="items.length">
      <thead>
        <tr>
          <th>Email</th>
          <th>Domains</th>
          <th>Joined</th>
          <th>Role</th>
          <th><span class="visually-hidden">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="user in items" :key="user.id">
          <td class="email" data-label="Email">{{ user.email }}</td>
          <td data-label="Domains">{{ user.domains }}</td>
          <td data-label="Joined">{{ formatDate(user.createdAt) }}</td>
          <td data-label="Role">{{ user.role === "ADMIN" ? "Admin" : "User" }}</td>
          <td class="actions">
            <span v-if="user.id === userStore.details?.id">This is you</span>
            <template v-else>
              <BaseButton variant="quiet" :loading="isPending" @click="toggleRole(user)">
                {{ user.role === "ADMIN" ? "Revoke admin" : "Make admin" }}
              </BaseButton>
              <BaseButton variant="quiet" @click="askToDelete(user)">Delete</BaseButton>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else-if="isLoaded">No users found.</p>
    <PageNavigation v-model="page" :total="total" :limit="limit" />

    <ConfirmDialog
      ref="deleteDialog"
      :title="`Delete ${selected?.email}?`"
      confirm-label="Delete user"
      :loading="isPending"
      @confirm="remove"
    >
      <p>All domains, certificates and notifications of this user will be deleted as well.</p>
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

.email {
  @include hostname;
}

td.actions {
  text-align: right;
  white-space: nowrap;

  > * + * {
    margin-left: space(2);
  }
}
</style>
