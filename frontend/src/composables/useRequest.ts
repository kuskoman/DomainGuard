import { ref } from "vue";
import { getErrorMessage } from "@/api/errors";
import { AlertType, useAlertStore } from "@/stores/alerts";

/** Runs a request, tracks if it is pending, and shows an alert when it fails. Returns whether it succeeded. */
export const useRequest = () => {
  const alertStore = useAlertStore();
  const isPending = ref(false);

  const run = async (request: () => Promise<unknown>, successMessage?: string): Promise<boolean> => {
    isPending.value = true;
    try {
      await request();
      if (successMessage) alertStore.addAlert(AlertType.Success, successMessage);
      return true;
    } catch (error) {
      alertStore.addAlert(AlertType.Error, getErrorMessage(error));
      return false;
    } finally {
      isPending.value = false;
    }
  };

  return { isPending, run };
};
