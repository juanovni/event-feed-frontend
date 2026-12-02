import type { Metadata } from "next";
import EditProfileForm from "@/components/profile/EditProfileForm";
import { Title } from "@/components/ui/title/Title";

export const metadata: Metadata = { title: { absolute: "Editar perfil | TheNextTicket" } };

export default function EditProfilePage() {

  return (
    <div className="space-y-6">
      <Title title="Editar perfil">{""}</Title>

      <EditProfileForm />
    </div>
  );
}