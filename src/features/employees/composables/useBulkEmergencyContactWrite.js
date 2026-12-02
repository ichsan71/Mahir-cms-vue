import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import {
  CREATE_EMPLOYEE_EMERGENCY_CONTACT_BULK,
  UPDATE_EMPLOYEE_EMERGENCY_CONTACT_BULK,
} from "../graphql/emergencyContact.queries";
import { useToastStore } from "@/stores/toast.store";

function cleanMessage(e) {
  const raw =
    e?.graphQLErrors?.[0]?.message || e?.networkError?.message || e?.message || "";
  return raw.replace(/^GraphQL error:\s*/i, "").trim();
}

// Layer logika tulis kontak darurat massal gabungan: baris baru → create, baris
// existing yang berubah → update. `applyBulk` menerima createItems & updateItems
// yang sudah disusun pemanggil, menjalankan mutation yang relevan, lalu memberi satu
// ringkasan toast. Mengembalikan { created, updated, queued } atau null bila gagal.
export function useBulkEmergencyContactWrite() {
  const toast = useToastStore();
  const submitting = ref(false);
  const { mutate: createMut } = useMutation(CREATE_EMPLOYEE_EMERGENCY_CONTACT_BULK);
  const { mutate: updateMut } = useMutation(UPDATE_EMPLOYEE_EMERGENCY_CONTACT_BULK);

  async function applyBulk({ createItems = [], updateItems = [], notifyEmail }) {
    if (submitting.value) return null;
    if (!createItems.length && !updateItems.length) {
      toast.error("Tidak ada kontak darurat untuk diproses.");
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
        const d = res?.data?.createEmployeeEmergencyContactBulk?.data;
        if (!d) throw new Error("Gagal membuat kontak darurat.");
        created = d.count ?? createItems.length;
        queued = queued || !!d.queued;
      }

      if (updateItems.length) {
        const res = await updateMut({ items: updateItems, notifyEmail: email });
        if (res?.errors?.length) throw new Error(res.errors[0].message);
        const d = res?.data?.updateEmployeeEmergencyContactBulk?.data;
        if (!d) throw new Error("Gagal memperbarui kontak darurat.");
        updated = d.count ?? updateItems.length;
        queued = queued || !!d.queued;
      }

      const parts = [];
      if (created) parts.push(`${created} kontak dibuat`);
      if (updated) parts.push(`${updated} kontak diperbarui`);
      const summary = parts.join(" & ");
      if (queued) {
        toast.success(`Diproses: ${summary}; ringkasan dikirim ke email.`);
      } else {
        toast.success(`Berhasil — ${summary}.`);
      }
      return { created, updated, queued };
    } catch (e) {
      toast.error(cleanMessage(e) || "Gagal menyimpan kontak darurat massal. Coba lagi.");
      return null;
    } finally {
      submitting.value = false;
    }
  }

  return { applyBulk, submitting };
}
