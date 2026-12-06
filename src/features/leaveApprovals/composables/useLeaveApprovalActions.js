import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import {
  APPROVE_LEAVE,
  REJECT_LEAVE,
  APPROVE_LEAVE_MANY,
  REJECT_LEAVE_MANY,
} from "../graphql/leaveApproval.queries";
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

// Layer logika aksi persetujuan cuti (approve/reject) oleh approver.
// `id` = id baris LeaveApproval (bukan id Leave).
export function useLeaveApprovalActions() {
  const toast = useToastStore();
  const error = ref("");
  const loading = ref(false);

  const { mutate: approveMut } = useMutation(APPROVE_LEAVE);
  const { mutate: rejectMut } = useMutation(REJECT_LEAVE);
  const { mutate: approveManyMut } = useMutation(APPROVE_LEAVE_MANY);
  const { mutate: rejectManyMut } = useMutation(REJECT_LEAVE_MANY);

  async function approveLeave(approvalId) {
    error.value = "";
    loading.value = true;
    try {
      const res = await approveMut({ approveLeaveId: Number(approvalId) });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      if (!res?.data?.approveLeave?.data) throw new Error("Gagal menyetujui cuti");
      toast.success("Cuti berhasil disetujui");
      return true;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menyetujui cuti. Coba lagi.";
      toast.error(error.value);
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function rejectLeave(approvalId) {
    error.value = "";
    loading.value = true;
    try {
      const res = await rejectMut({ rejectLeaveId: Number(approvalId) });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      if (!res?.data?.rejectLeave?.data) throw new Error("Gagal menolak cuti");
      toast.success("Cuti berhasil ditolak");
      return true;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menolak cuti. Coba lagi.";
      toast.error(error.value);
      return false;
    } finally {
      loading.value = false;
    }
  }

  // Ringkas hasil massal (LeaveApprovalBulkApprovalResult) jadi toast + nilai balik.
  // `verb` = "disetujui" | "ditolak".
  function reportBulk(data, verb) {
    if (!data) return null;
    const n = data.count ?? 0;
    if (data.queued) {
      toast.success(`Permintaan ${verb} sedang diproses di latar belakang.`);
    } else {
      toast.success(`${n} pengajuan cuti ${verb}`);
    }
    if (data.failed?.length) {
      toast.error(`${data.failed.length} pengajuan gagal: ${data.failed[0].error}`);
    }
    return data;
  }

  async function approveLeaveMany(approvalIds, remark = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await approveManyMut({
        ids: approvalIds.map(Number),
        remark: remark?.trim() || null,
      });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      return reportBulk(res?.data?.approveLeaveMany?.data, "disetujui");
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menyetujui cuti terpilih. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function rejectLeaveMany(approvalIds, remark = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await rejectManyMut({
        ids: approvalIds.map(Number),
        remark: remark?.trim() || null,
      });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      return reportBulk(res?.data?.rejectLeaveMany?.data, "ditolak");
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menolak cuti terpilih. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  return { approveLeave, rejectLeave, approveLeaveMany, rejectLeaveMany, error, loading };
}
