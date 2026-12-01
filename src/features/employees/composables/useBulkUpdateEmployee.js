import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import { UPDATE_EMPLOYEE_BULK } from "../graphql/employee.queries";
import { useToastStore } from "@/stores/toast.store";

function cleanMessage(e) {
  const raw =
    e?.graphQLErrors?.[0]?.message || e?.networkError?.message || e?.message || "";
  return raw.replace(/^GraphQL error:\s*/i, "").trim();
}

// Layer logika ubah data karyawan massal (updateEmployeeBulk). `items` = daftar
// { id, ...field } (hanya field yang disertakan yang diubah). Backend bisa
// memprosesnya langsung atau async (queued); respons { count, queued, requestId }.
export function useBulkUpdateEmployee() {
  const toast = useToastStore();
  const submitting = ref(false);
  const { mutate } = useMutation(UPDATE_EMPLOYEE_BULK);

  async function updateBulk({ items, notifyEmail }) {
    if (submitting.value) return null;
    if (!items?.length) {
      toast.error("Tidak ada karyawan untuk diubah.");
      return null;
    }
    submitting.value = true;
    try {
      const res = await mutate({ items, notifyEmail: notifyEmail?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const data = res?.data?.updateEmployeeBulk?.data;
      if (!data) throw new Error("Gagal mengubah data karyawan massal.");

      const n = data.count ?? items.length;
      if (data.queued) {
        toast.success(
          `${n} karyawan sedang diproses; ringkasan hasil dikirim ke email.`,
        );
      } else {
        toast.success(`${n} karyawan berhasil diperbarui.`);
      }
      return data;
    } catch (e) {
      toast.error(cleanMessage(e) || "Gagal mengubah data karyawan massal. Coba lagi.");
      return null;
    } finally {
      submitting.value = false;
    }
  }

  return { updateBulk, submitting };
}
