import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import {
  CREATE_EMPLOYEE_SALARY_BULK,
  UPDATE_EMPLOYEE_SALARY_BULK,
} from "../graphql/salary.queries";
import { useToastStore } from "@/stores/toast.store";

function cleanMessage(e) {
  const raw =
    e?.graphQLErrors?.[0]?.message || e?.networkError?.message || e?.message || "";
  return raw.replace(/^GraphQL error:\s*/i, "").trim();
}

// Layer logika tulis struktur gaji massal gabungan: karyawan BELUM punya struktur
// → createEmployeeSalaryBulk (record baru), karyawan SUDAH punya → updateEmployeeSalaryBulk
// (ubah record existing, tidak dihapus). `applyBulk` menerima createItems & updateItems
// yang sudah disusun pemanggil, menjalankan mutation yang relevan, lalu memberi
// satu ringkasan toast. Mengembalikan { created, updated, queued } atau null bila gagal.
export function useBulkSalaryWrite() {
  const toast = useToastStore();
  const submitting = ref(false);
  const { mutate: createMut } = useMutation(CREATE_EMPLOYEE_SALARY_BULK);
  const { mutate: updateMut } = useMutation(UPDATE_EMPLOYEE_SALARY_BULK);

  async function applyBulk({ createItems = [], updateItems = [], notifyEmail }) {
    if (submitting.value) return null;
    if (!createItems.length && !updateItems.length) {
      toast.error("Tidak ada karyawan untuk diproses.");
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
        const d = res?.data?.createEmployeeSalaryBulk?.data;
        if (!d) throw new Error("Gagal membuat struktur gaji.");
        created = d.count ?? createItems.length;
        queued = queued || !!d.queued;
      }

      if (updateItems.length) {
        const res = await updateMut({ items: updateItems, notifyEmail: email });
        if (res?.errors?.length) throw new Error(res.errors[0].message);
        const d = res?.data?.updateEmployeeSalaryBulk?.data;
        if (!d) throw new Error("Gagal memperbarui struktur gaji.");
        updated = d.count ?? updateItems.length;
        queued = queued || !!d.queued;
      }

      const parts = [];
      if (created) parts.push(`${created} struktur dibuat`);
      if (updated) parts.push(`${updated} struktur diperbarui`);
      const summary = parts.join(" & ");
      if (queued) {
        toast.success(`Diproses: ${summary}; ringkasan dikirim ke email.`);
      } else {
        toast.success(`Berhasil — ${summary}.`);
      }
      return { created, updated, queued };
    } catch (e) {
      toast.error(cleanMessage(e) || "Gagal menyimpan struktur gaji massal. Coba lagi.");
      return null;
    } finally {
      submitting.value = false;
    }
  }

  return { applyBulk, submitting };
}
