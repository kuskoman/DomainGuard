<script setup lang="ts">
import { RouterLink, useRouter } from "vue-router";
import { useNotificationsStore } from "@/stores/notifications";
import { useUserStore } from "@/stores/user";
import AppLogo from "./AppLogo.vue";

const router = useRouter();
const userStore = useUserStore();
const notificationsStore = useNotificationsStore();

const logOut = async () => {
  await userStore.logOut();
  await router.push("/user/login");
};
</script>

<template>
  <header>
    <div class="bar">
      <RouterLink :to="userStore.isLoggedIn ? '/domains' : '/'" class="brand"><AppLogo />DomainGuard</RouterLink>
      <nav v-if="userStore.isLoggedIn" aria-label="Main">
        <RouterLink to="/domains">Domains</RouterLink>
        <RouterLink to="/notifications">
          Notifications
          <span v-if="notificationsStore.unreadCount" class="count">
            {{ notificationsStore.unreadCount }}<span class="visually-hidden"> unread</span>
          </span>
        </RouterLink>
        <RouterLink v-if="userStore.isAdmin" to="/admin">Admin</RouterLink>
        <RouterLink to="/user">Account</RouterLink>
        <button type="button" @click="logOut">Log out</button>
      </nav>
      <nav v-else aria-label="Main">
        <RouterLink to="/user/login">Log in</RouterLink>
        <RouterLink to="/user/register">Sign up</RouterLink>
      </nav>
    </div>
  </header>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

header {
  border-bottom: 1px solid color(line);
}

.bar {
  @include page-gutter;

  position: relative;
  display: flex;
  flex-wrap: wrap;
  column-gap: space(8);
  align-items: center;
  justify-content: space-between;
}

.brand {
  @include title;

  display: inline-flex;
  gap: space(3);
  align-items: center;
  padding-block: space(4);
  color: color(ink);
  font-size: 1.125rem;
  text-decoration: none;
}

nav {
  display: flex;
  gap: space(6);
  overflow-x: auto;

  a,
  button {
    @include focus-ring;

    flex: none;
    padding: space(4) 0;
    border: 0;
    border-bottom: 3px solid transparent;
    background: none;
    color: color(muted);
    text-decoration: none;
    cursor: pointer;

    &:focus-visible {
      outline-offset: -3px;
    }

    &:hover {
      color: color(ink);
    }
  }

  .router-link-active {
    border-bottom-color: color(brand);
    color: color(ink);
    font-weight: 600;
  }

  @include until(phone) {
    gap: space(5);
    width: 100%;

    a {
      padding-block: space(2) space(3);
    }

    // next to the logo, there is no space for it in the row with links
    button {
      position: absolute;
      top: 0;
      right: space(5);
    }
  }
}

.count {
  display: inline-block;
  min-width: 1.375rem;
  padding-inline: space(1);
  border-radius: 1rem;
  background: color(danger);
  color: color(on-danger);
  font-size: 0.8125rem;
  font-weight: 600;
  text-align: center;
}
</style>
