import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import {
  APPROVE_OVERTIME,
  REJECT_OVERTIME,
  APPROVE_OVERTIME_MANY,
  REJECT_OVERTIME_MANY,
} from "../graphql/overtimeApproval.queries";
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

// Layer logika aksi persetujuan lembur (approve/reject) oleh approver.
// `id` = id baris OvertimeApproval (bukan id Overtime).
export function useOvertimeApprovalActions() {
  const toast = useToastStore();
  const error = ref("");
  const loading = ref(false);

  const { mutate: approveMut } = useMutation(APPROVE_OVERTIME);
  const { mutate: rejectMut } = useMutation(REJECT_OVERTIME);
  const { mutate: approveManyMut } = useMutation(APPROVE_OVERTIME_MANY);
  const { mutate: rejectManyMut } = useMutation(REJECT_OVERTIME_MANY);

  async function approveOvertime(approvalId, remark = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await approveMut({ approveOvertimeId: Number(approvalId), remark: remark?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      if (!res?.data?.approveOvertime?.data) throw new Error("Gagal menyetujui lembur");
      toast.success("Lembur berhasil disetujui");
      return true;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menyetujui lembur. Coba lagi.";
      toast.error(error.value);
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function rejectOvertime(approvalId, remark = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await rejectMut({ rejectOvertimeId: Number(approvalId), remark: remark?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      if (!res?.data?.rejectOvertime?.data) throw new Error("Gagal menolak lembur");
      toast.success("Lembur berhasil ditolak");
      return true;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menolak lembur. Coba lagi.";
      toast.error(error.value);
      return false;
    } finally {
      loading.value = false;
    }
  }

  // Ringkas hasil massal (OvertimeApprovalBulkApprovalResult) jadi toast + nilai balik.
  // `verb` = "disetujui" | "ditolak".
  function reportBulk(data, verb) {
    if (!data) return null;
    const n = data.count ?? 0;
    if (data.queued) {
      toast.success(`Permintaan ${verb} sedang diproses di latar belakang.`);
    } else {
      toast.success(`${n} pengajuan lembur ${verb}`);
    }
    if (data.failed?.length) {
      toast.error(`${data.failed.length} pengajuan gagal: ${data.failed[0].error}`);
    }
    return data;
  }

  async function approveOvertimeMany(approvalIds, remark = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await approveManyMut({
        ids: approvalIds.map(Number),
        remark: remark?.trim() || null,
      });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      return reportBulk(res?.data?.approveOvertimeMany?.data, "disetujui");
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menyetujui lembur terpilih. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function rejectOvertimeMany(approvalIds, remark = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await rejectManyMut({
        ids: approvalIds.map(Number),
        remark: remark?.trim() || null,
      });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      return reportBulk(res?.data?.rejectOvertimeMany?.data, "ditolak");
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menolak lembur terpilih. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  return { approveOvertime, rejectOvertime, approveOvertimeMany, rejectOvertimeMany, error, loading };
}
