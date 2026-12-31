<script setup lang="ts">
import BaseButton from "@/components/ui/BaseButton.vue";
import ExpiryList from "@/components/expiry/ExpiryList.vue";
import { useUserStore } from "@/stores/user";

definePage({ meta: { public: true } });

const userStore = useUserStore();

const DAY = 24 * 60 * 60 * 1000;
const createExample = (name: string, days: number) => ({
  id: name,
  name,
  expirationDate: new Date(Date.now() + (days + 0.5) * DAY).toISOString(),
  lastCheckedAt: null,
  createdAt: new Date().toISOString(),
});

const examples = [
  createExample("shop.example.com", 4),
  createExample("example.com", 23),
  createExample("api.example.com", 71),
  createExample("example.org", 312),
];
</script>

<template>
  <section class="intro">
    <h1>Know when your domains and certificates run out</h1>
    <p>
      Add a domain once. DomainGuard finds its SSL certificates, checks them every two hours and warns you 30 days
      before a domain expires, and 7 days before a certificate does.
    </p>
    <div class="actions">
      <BaseButton v-if="userStore.isLoggedIn" to="/domains">Open your domains</BaseButton>
      <template v-else>
        <BaseButton to="/user/register">Create account</BaseButton>
        <BaseButton to="/user/login" variant="quiet">Log in</BaseButton>
      </template>
    </div>
  </section>
  <ExpiryList :items="examples" label="Example" />
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

.intro {
  display: grid;
  gap: space(5);
  max-width: 42rem;
  margin-block: space(8) space(16);

  @include until(phone) {
    margin-block: space(2) space(10);
  }
}

h1 {
  font-size: clamp(2.25rem, 1.5rem + 3.4vw, 3.75rem);
}

p {
  font-size: 1.125rem;
}

.actions {
  display: flex;
  gap: space(3);
}
</style>
