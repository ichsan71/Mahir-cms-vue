import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import {
  CREATE_EMPLOYEE_TAX_INFO_BULK,
  UPDATE_EMPLOYEE_TAX_INFO_BULK,
} from "../graphql/taxInfo.queries";
import { useToastStore } from "@/stores/toast.store";

function cleanMessage(e) {
  const raw =
    e?.graphQLErrors?.[0]?.message || e?.networkError?.message || e?.message || "";
  return raw.replace(/^GraphQL error:\s*/i, "").trim();
}

// Layer logika tulis info pajak massal gabungan: karyawan BELUM punya info pajak →
// createEmployeeTaxInfoBulk (record baru), karyawan SUDAH punya → updateEmployeeTaxInfoBulk
// (ubah record existing). `applyBulk` menerima createItems & updateItems yang sudah
// disusun pemanggil, menjalankan mutation yang relevan, lalu memberi satu ringkasan
// toast. Mengembalikan { created, updated, queued } atau null bila gagal.
export function useBulkTaxInfoWrite() {
  const toast = useToastStore();
  const submitting = ref(false);
  const { mutate: createMut } = useMutation(CREATE_EMPLOYEE_TAX_INFO_BULK);
  const { mutate: updateMut } = useMutation(UPDATE_EMPLOYEE_TAX_INFO_BULK);

  async function applyBulk({ createItems = [], updateItems = [], notifyEmail }) {
    if (submitting.value) return null;
    if (!createItems.length && !updateItems.length) {
      toast.error("Tidak ada info pajak untuk diproses.");
      return null;
    }
    submitting.value = true;
    const email = notifyEmail?.trim() || null;
    try {
      let created = 0;
      let updated = 0;
      let queued = false;

      if (createItems.length) {
        const res = await createMut({ items: createItems, notifyEmail: email });
        if (res?.errors?.length) throw new Error(res.errors[0].message);
        const d = res?.data?.createEmployeeTaxInfoBulk?.data;
        if (!d) throw new Error("Gagal membuat info pajak.");
        created = d.count ?? createItems.length;
        queued = queued || !!d.queued;
      }

      if (updateItems.length) {
        const res = await updateMut({ items: updateItems, notifyEmail: email });
        if (res?.errors?.length) throw new Error(res.errors[0].message);
        const d = res?.data?.updateEmployeeTaxInfoBulk?.data;
        if (!d) throw new Error("Gagal memperbarui info pajak.");
        updated = d.count ?? updateItems.length;
        queued = queued || !!d.queued;
      }

      const parts = [];
      if (created) parts.push(`${created} data dibuat`);
      if (updated) parts.push(`${updated} data diperbarui`);
      const summary = parts.join(" & ");
      if (queued) {
        toast.success(`Diproses: ${summary}; ringkasan dikirim ke email.`);
      } else {
        toast.success(`Berhasil — ${summary}.`);
      }
      return { created, updated, queued };
    } catch (e) {
      toast.error(cleanMessage(e) || "Gagal menyimpan info pajak massal. Coba lagi.");
      return null;
    } finally {
      submitting.value = false;
    }
  }

  return { applyBulk, submitting };
}
