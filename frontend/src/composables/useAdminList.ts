import { onMounted, ref, watch } from "vue";
import { apiClient } from "@/api/client";
import type { Page } from "@/api/interfaces/admin.responses";
import { useRequest } from "./useRequest";

const LIMIT = 20;
const SEARCH_DELAY = 300;

/** Paginated list with a search, used by all tables in the admin panel */
export const useAdminList = <T>(path: string) => {
  const { run } = useRequest();
  const items = ref<T[]>([]);
  const total = ref(0);
  const page = ref(1);
  const search = ref("");
  const isLoaded = ref(false);
  let lastRequest = 0;
  let timeout: ReturnType<typeof setTimeout> | undefined;

  const fetchItems = () =>
    run(async () => {
      const request = ++lastRequest;
      const params = { page: page.value, limit: LIMIT, search: search.value.trim() || undefined };
      const { data } = await apiClient.get<Page<T>>(path, { params });
      // response of a previous search can come later than the current one
      if (request !== lastRequest) return;

      items.value = data.items;
      total.value = data.total;
      isLoaded.value = true;
    });

  watch(page, fetchItems);
  watch(search, () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      if (page.value === 1) return fetchItems();
      page.value = 1;
    }, SEARCH_DELAY);
  });
  onMounted(fetchItems);

  return { items, total, page, search, isLoaded, limit: LIMIT, fetchItems };
};
