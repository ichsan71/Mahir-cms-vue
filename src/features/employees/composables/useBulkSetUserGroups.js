import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import { SET_USER_GROUPS_BULK } from "../graphql/access.queries";
import { useToastStore } from "@/stores/toast.store";

function cleanMessage(e) {
  const raw =
    e?.graphQLErrors?.[0]?.message || e?.networkError?.message || e?.message || "";
  return raw.replace(/^GraphQL error:\s*/i, "").trim();
}

// Layer logika setel group BANYAK user sekaligus (setUserGroupsBulk). `items` =
// daftar { userId, access } di mana `access` = daftar NAMA group. Backend bisa
// memprosesnya langsung atau async (queued); respons { count, queued, requestId }.
export function useBulkSetUserGroups() {
  const toast = useToastStore();
  const submitting = ref(false);
  const { mutate } = useMutation(SET_USER_GROUPS_BULK);

  async function setGroupsBulk({ items, notifyEmail }) {
    if (submitting.value) return null;
    if (!items?.length) {
      toast.error("Tidak ada karyawan untuk diubah.");
      return null;
    }
    submitting.value = true;
    try {
      const res = await mutate({ items, notifyEmail: notifyEmail?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const data = res?.data?.setUserGroupsBulk?.data;
      if (!data) throw new Error("Gagal menyimpan hak akses massal.");

      const n = data.count ?? items.length;
      if (data.queued) {
        toast.success(
          `${n} karyawan sedang diproses; ringkasan hasil dikirim ke email.`,
        );
      } else {
        toast.success(`Hak akses ${n} karyawan berhasil disimpan.`);
      }
      return data;
    } catch (e) {
      toast.error(cleanMessage(e) || "Gagal menyimpan hak akses massal. Coba lagi.");
      return null;
    } finally {
      submitting.value = false;
    }
  }

  return { setGroupsBulk, submitting };
}
