'use client';

import { UserSuggestions } from "@/components";
import { useAuthStore } from "@/store";

export default function EventsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const signedIn = useAuthStore(state => Boolean(state.user));
  return (
    <>
      {/* Contenido principal */}
      <div className="flex w-full md:max-w-5xl mx-auto gap-10">
        {/* Feed central */}
        <div className={signedIn ? "w-full max-w-xl" : "mx-auto w-full max-w-xl"}>{children}</div>

        {/* Columna de sugerencias */}
        {signedIn && <aside className="hidden lg:block w-80">
          <div className="sticky top-24 space-y-6">
            <section>
              <UserSuggestions />
            </section>
          </div>
        </aside>}
        
      </div>
    </>
  );
}
