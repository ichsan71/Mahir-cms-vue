import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import { CREATE_OVERTIME, SUBMIT_OVERTIME, CANCEL_OVERTIME } from "../graphql/overtime.queries";
import { useToastStore } from "@/stores/toast.store";

// Bersihkan prefix teknis dari pesan error GraphQL/Apollo.
function cleanMessage(e) {
  const raw =
    e?.graphQLErrors?.[0]?.message ||
    e?.networkError?.message ||
    e?.message ||
    "";
  return raw.replace(/^GraphQL error:\s*/i, "").trim();
}

// Layer logika ajukan/kirim/batal lembur.
export function useOvertimeForm() {
  const toast = useToastStore();
  const error = ref("");
  const loading = ref(false);

  const { mutate: createMut } = useMutation(CREATE_OVERTIME);
  const { mutate: submitMut } = useMutation(SUBMIT_OVERTIME);
  const { mutate: cancelMut } = useMutation(CANCEL_OVERTIME);

  async function createOvertime(input) {
    error.value = "";
    loading.value = true;
    try {
      const res = await createMut({ input });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const created = res?.data?.createOvertime?.data;
      if (!created) throw new Error("Gagal mengajukan lembur");
      toast.success("Pengajuan lembur berhasil dibuat");
      return created;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal mengajukan lembur. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  // Kirim pengajuan (DRAFT → alur persetujuan).
  async function submitOvertime(id) {
    error.value = "";
    loading.value = true;
    try {
      const res = await submitMut({ submitOvertimeId: Number(id) });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const submitted = res?.data?.submitOvertime?.data;
      if (!submitted) throw new Error("Gagal mengirim pengajuan");
      toast.success("Pengajuan lembur berhasil dikirim");
      return submitted;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal mengirim pengajuan. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  // Batalkan pengajuan.
  async function cancelOvertime(id) {
    error.value = "";
    loading.value = true;
    try {
      const res = await cancelMut({ cancelOvertimeId: Number(id) });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const cancelled = res?.data?.cancelOvertime?.data;
      if (!cancelled) throw new Error("Gagal membatalkan pengajuan");
      toast.success("Pengajuan lembur berhasil dibatalkan");
      return cancelled;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal membatalkan pengajuan. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  return { createOvertime, submitOvertime, cancelOvertime, error, loading };
}
