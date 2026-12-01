import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import { ADMIN_CHANGE_EMAIL_BULK } from "../graphql/access.queries";
import { useToastStore } from "@/stores/toast.store";

function cleanMessage(e) {
  const raw =
    e?.graphQLErrors?.[0]?.message || e?.networkError?.message || e?.message || "";
  return raw.replace(/^GraphQL error:\s*/i, "").trim();
}

// Layer logika ubah email massal (adminChangeEmailBulk). `items` = daftar
// { userId, newEmail }. Backend bisa memprosesnya langsung atau async (queued);
// respons mengembalikan { count, queued, requestId, results }.
export function useBulkChangeEmail() {
  const toast = useToastStore();
  const submitting = ref(false);
  const { mutate } = useMutation(ADMIN_CHANGE_EMAIL_BULK);

  async function changeBulk({ items, notifyEmail }) {
    if (submitting.value) return null;
    if (!items?.length) {
      toast.error("Tidak ada data email untuk diubah.");
      return null;
    }
    submitting.value = true;
    try {
      const res = await mutate({ items, notifyEmail: notifyEmail?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const data = res?.data?.adminChangeEmailBulk?.data;
      if (!data) throw new Error("Gagal mengubah email massal.");

      const n = data.count ?? items.length;
      if (data.queued) {
        toast.success(
          `${n} perubahan email sedang diproses; ringkasan hasil dikirim ke email.`,
        );
      } else {
        toast.success(`${n} email karyawan berhasil diubah.`);
      }
      return data;
    } catch (e) {
      toast.error(cleanMessage(e) || "Gagal mengubah email massal. Coba lagi.");
      return null;
    } finally {
      submitting.value = false;
    }
  }

  return { changeBulk, submitting };
}
