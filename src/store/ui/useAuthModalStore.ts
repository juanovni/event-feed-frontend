
import { create } from "zustand";
import { AuthAction, Event } from "@/interfaces";

export interface AuthModalPayload {
  event?: Pick<Event, "id" | "slug"> & { user: Pick<Event["user"], "name" | "lastName" | "avatar"> };
  action?: AuthAction;
  redirectTo?: string;
  isPurchase?: boolean;
  whatsappCheckoutToken?: string;
}

interface AuthModalState {
  isOpen: boolean;
  callback?: () => void;
  payload?: AuthModalPayload;
  openModal: (
    cb?: () => void,
    payload?: AuthModalPayload
  ) => void;

  closeModal: () => void;
}

export const useAuthModalStore = create<AuthModalState>((set) => ({
  isOpen: false,
  callback: undefined,
  payload: undefined,

  openModal: (cb, payload) =>
    set({
      isOpen: true,
      callback: cb,
      payload,
    }),

  closeModal: () =>
    set({
      isOpen: false,
      callback: undefined,
      payload: undefined,
    }),
}));
