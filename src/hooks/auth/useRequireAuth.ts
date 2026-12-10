import { useRouter } from "next/navigation";
import { useAuthStore, type AuthModalPayload } from "@/store";
import { getEventLoginHref, getLoginHref } from "@/utils/event-login";

export const useRequireAuth = () => {
  const user = useAuthStore(state => state.user);
  const router = useRouter();

  const requireAuth = (callback?: () => void, payload?: AuthModalPayload) => {
    if (user) {
      callback?.();
      return;
    }

    const { event, action, redirectTo, whatsappCheckoutToken, isPurchase } = payload ?? {};
    if (event?.slug && (action === "JOIN" || action === "INTEREST")) {
      router.push(getEventLoginHref({ id: event.id, slug: event.slug }, action, redirectTo, whatsappCheckoutToken, isPurchase));
      return;
    }

    const currentPage = window.location.pathname + window.location.search;
    router.push(getLoginHref(redirectTo ?? currentPage));
  };

  return { requireAuth };
};
