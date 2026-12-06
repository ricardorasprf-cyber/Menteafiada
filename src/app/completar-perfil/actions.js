"use server";

import { currentUser } from "@clerk/nextjs/server";
import { getProfilesDatabase, isValidBirthdate } from "@/lib/profileServer";

export async function salvarDataNascimento(dataFormatada) {
  try {
    const user = await currentUser();

    if (!user) {
      return { success: false, error: "Usuário não autenticado." };
    }

    if (!isValidBirthdate(dataFormatada)) {
      return { success: false, error: "Data inválida." };
    }

    const database = getProfilesDatabase();

    // 1. Tenta atualizar o registro existente
    const { data, error } = await database
      .from("profiles")
      .update({ data_nascimento: dataFormatada })
      .eq("clerk_id", user.id)
      .select("id");

    if (error) {
      console.error("Erro no Supabase update:", error.code);
      return { success: false, error: "Não foi possível salvar a data." };
    }

    // 2. Se o webhook do Clerk ainda não criou o perfil, cria com os dados da conta
    if (!data || data.length === 0) {
      const email = user.primaryEmailAddress?.emailAddress ?? null;
      const { error: insertError } = await database
        .from("profiles")
        .upsert({
          clerk_id: user.id,
          name: user.fullName || email,
          email,
          role: user.publicMetadata?.role || "participant",
          data_nascimento: dataFormatada,
        }, { onConflict: "clerk_id" });

      if (insertError) {
        console.error("Erro no Supabase insert:", insertError.code);
        return { success: false, error: "Não foi possível salvar a data." };
      }
    }

    return { success: true };
  } catch (err) {
    console.error("Erro interno:", err?.message);
    return { success: false, error: "Erro interno do servidor." };
  }
}
