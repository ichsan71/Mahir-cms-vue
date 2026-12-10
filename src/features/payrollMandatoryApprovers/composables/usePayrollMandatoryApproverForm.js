import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import {
  CREATE_PAYROLL_MANDATORY_APPROVER,
  EDIT_PAYROLL_MANDATORY_APPROVER,
  DELETE_PAYROLL_MANDATORY_APPROVER,
  CREATE_PAYROLL_MANDATORY_APPROVER_BULK,
  UPDATE_PAYROLL_MANDATORY_APPROVER_BULK,
  LIST_PAYROLL_MANDATORY_APPROVER,
} from "../graphql/payrollMandatoryApprover.queries";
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

// Layer logika tambah/ubah/hapus approver wajib penggajian + refresh daftar.
export function usePayrollMandatoryApproverForm() {
  const toast = useToastStore();
  const error = ref("");
  const loading = ref(false);

  const refetchQueries = [{ query: LIST_PAYROLL_MANDATORY_APPROVER }];

  const { mutate: createMut } = useMutation(CREATE_PAYROLL_MANDATORY_APPROVER, { refetchQueries, awaitRefetchQueries: true });
  const { mutate: editMut } = useMutation(EDIT_PAYROLL_MANDATORY_APPROVER, { refetchQueries, awaitRefetchQueries: true });
  const { mutate: deleteMut } = useMutation(DELETE_PAYROLL_MANDATORY_APPROVER, { refetchQueries, awaitRefetchQueries: true });
  const { mutate: createBulkMut } = useMutation(CREATE_PAYROLL_MANDATORY_APPROVER_BULK, { refetchQueries, awaitRefetchQueries: true });
  const { mutate: updateBulkMut } = useMutation(UPDATE_PAYROLL_MANDATORY_APPROVER_BULK, { refetchQueries, awaitRefetchQueries: true });

  async function createApprover(input) {
    error.value = "";
    loading.value = true;
    try {
      const res = await createMut({ input });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const created = res?.data?.createPayrollMandatoryApprover?.data;
      if (!created) throw new Error("Gagal menambah approver wajib");
      toast.success("Approver wajib berhasil ditambahkan");
      return created;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menambah approver wajib. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function editApprover(id, input) {
    error.value = "";
    loading.value = true;
    try {
      const res = await editMut({ editPayrollMandatoryApproverId: Number(id), input });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const updated = res?.data?.editPayrollMandatoryApprover?.data;
      if (!updated) throw new Error("Gagal mengubah approver wajib");
      toast.success("Approver wajib berhasil diperbarui");
      return updated;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal mengubah approver wajib. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  // Soft delete: `hard` selalu false sesuai kebijakan.
  async function deleteApprover(id) {
    error.value = "";
    loading.value = true;
    try {
      const res = await deleteMut({ deletePayrollMandatoryApproverId: Number(id), hard: false });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      toast.success("Approver wajib berhasil dihapus");
      return true;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menghapus approver wajib. Coba lagi.";
      toast.error(error.value);
      return false;
    } finally {
      loading.value = false;
    }
  }

  // Tambah banyak approver sekaligus. `items` = daftar PayrollMandatoryApproverInput.
  async function createApproverBulk(items, notifyEmail = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await createBulkMut({ items, notifyEmail: notifyEmail?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const data = res?.data?.createPayrollMandatoryApproverBulk?.data;
      if (!data) throw new Error("Gagal menambah approver massal");
      if (data.queued) toast.success("Permintaan sedang diproses di latar belakang.");
      else toast.success(`${data.count ?? 0} approver berhasil ditambahkan`);
      return data;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menambah approver massal. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  // Ubah banyak approver sekaligus. `items` = daftar PayrollMandatoryApproverBulkUpdateInput (wajib id).
  async function updateApproverBulk(items, notifyEmail = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await updateBulkMut({ items, notifyEmail: notifyEmail?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const data = res?.data?.updatePayrollMandatoryApproverBulk?.data;
      if (!data) throw new Error("Gagal mengubah approver massal");
      if (data.queued) toast.success("Permintaan sedang diproses di latar belakang.");
      else toast.success(`${data.count ?? 0} approver berhasil diperbarui`);
      return data;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal mengubah approver massal. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  return { createApprover, editApprover, deleteApprover, createApproverBulk, updateApproverBulk, error, loading };
}
