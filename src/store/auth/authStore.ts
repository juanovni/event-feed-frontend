import { eventApi } from "@/api/event.api";
import { isAxiosError } from "axios";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PreRegisterData, RegisterData } from "@/interfaces/user.interface";
import { toast } from "sonner";

interface User {
  id: string;
  name: string;
  lastName?: string;
  username: string;
  role?: string;
  avatar?: string;
  email: string;
  description?: string;
  gender: string;
  birthdate: string;
  location?: string;
  phone?: string | null;
  createdAt: string;
  categories?: { id: string; name: string }[];
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (credential: string, password?: string) => Promise<void>;
  preRegister: (data: PreRegisterData) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshAccessToken: () => Promise<void>;
  setUser: (user: User | null) => void;
}

function profileForSession(user: User | null | undefined): User | null {
  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    lastName: user.lastName,
    username: user.username,
    role: user.role,
    avatar: user.avatar,
    email: user.email,
    description: user.description,
    gender: user.gender,
    birthdate: user.birthdate,
    location: user.location,
    phone: user.phone,
    createdAt: user.createdAt,
    categories: user.categories?.map(({ id, name }) => ({ id, name })),
  };
}

type StoredAuth = Pick<AuthState, "user" | "accessToken" | "refreshToken">;

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,

      setUser: (user) => set({ user: profileForSession(user) }),

      async login(email, password) {
        const { data } = await eventApi.post("/auth/login", { email, password });
        set({
          user: profileForSession(data.user),
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
        });
      },

      async loginWithGoogle(credential, password) {
        const { data } = await eventApi.post("/auth/google", { credential, password });
        set({
          user: profileForSession(data.user),
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
        });
      },

      async preRegister(data: PreRegisterData) {
        try {
          const { data: resp } = await eventApi.post("/auth/pre-register", data);
          set({
            user: profileForSession(resp.user),
          });
        } catch (error: any) {
          toast.error(error?.response?.data?.message || "Error en pre-registro");
          throw new Error("Error en pre-registro");
        }
      },

      async register(data: RegisterData) {
        const { data: resp } = await eventApi.post("/auth/complete-register", data);

        set({
          user: profileForSession(resp.user),
          accessToken: resp.accessToken,
          refreshToken: resp.refreshToken,
        });
      },

      async logout() {
        const { refreshToken } = get();
        try {
          if (refreshToken) await eventApi.post("/auth/logout", { refreshToken });
        } finally {
          if (get().refreshToken === refreshToken) {
            set({ user: null, accessToken: null, refreshToken: null });
          }
        }
      },

      async refreshAccessToken() {
        const { refreshToken } = get();
        if (!refreshToken) return;

        try {
          const { data } = await eventApi.post("/auth/refresh", { refreshToken });
          if (get().refreshToken === refreshToken) {
            set({ accessToken: data.accessToken, refreshToken: data.refreshToken });
          }
        } catch (error) {
          const status = isAxiosError(error) ? error.response?.status : undefined;
          if ((status === 401 || status === 403) && get().refreshToken === refreshToken) {
            set({ user: null, accessToken: null, refreshToken: null });
          }
        }
      },
    }),
    {
      name: "auth-storage", // 🔹 nombre de la key en localStorage
      version: 1,
      // Remove sensitive profile fields persisted by earlier profile responses.
      migrate: (persistedState) => {
        const previous = persistedState as Partial<StoredAuth> | null;
        return {
          user: profileForSession(previous?.user),
          accessToken: previous?.accessToken ?? null,
          refreshToken: previous?.refreshToken ?? null,
        };
      },
      partialize: (state) => ({
        user: profileForSession(state.user),
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    }
  )
);
