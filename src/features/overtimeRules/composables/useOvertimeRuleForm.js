import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import {
  CREATE_OVERTIME_RULE,
  EDIT_OVERTIME_RULE,
  DELETE_OVERTIME_RULE,
  CREATE_OVERTIME_RULE_BULK,
  UPDATE_OVERTIME_RULE_BULK,
  LIST_OVERTIME_RULE,
} from "../graphql/overtimeRule.queries";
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

// Layer logika tambah/ubah/hapus aturan lembur + refresh daftar.
export function useOvertimeRuleForm() {
  const toast = useToastStore();
  const error = ref("");
  const loading = ref(false);

  const refetchQueries = [{ query: LIST_OVERTIME_RULE }];

  const { mutate: createMut } = useMutation(CREATE_OVERTIME_RULE, { refetchQueries, awaitRefetchQueries: true });
  const { mutate: editMut } = useMutation(EDIT_OVERTIME_RULE, { refetchQueries, awaitRefetchQueries: true });
  const { mutate: deleteMut } = useMutation(DELETE_OVERTIME_RULE, { refetchQueries, awaitRefetchQueries: true });
  const { mutate: createBulkMut } = useMutation(CREATE_OVERTIME_RULE_BULK, { refetchQueries, awaitRefetchQueries: true });
  const { mutate: updateBulkMut } = useMutation(UPDATE_OVERTIME_RULE_BULK, { refetchQueries, awaitRefetchQueries: true });

  async function createOvertimeRule(input) {
    error.value = "";
    loading.value = true;
    try {
      const res = await createMut({ input });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const created = res?.data?.createOvertimeRule?.data;
      if (!created) throw new Error("Gagal menambah aturan lembur");
      toast.success("Aturan lembur berhasil ditambahkan");
      return created;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menambah aturan lembur. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function editOvertimeRule(id, input) {
    error.value = "";
    loading.value = true;
    try {
      const res = await editMut({ editOvertimeRuleId: Number(id), input });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const updated = res?.data?.editOvertimeRule?.data;
      if (!updated) throw new Error("Gagal mengubah aturan lembur");
      toast.success("Aturan lembur berhasil diperbarui");
      return updated;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal mengubah aturan lembur. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  // Soft delete: `hard` selalu false sesuai kebijakan.
  async function deleteOvertimeRule(id) {
    error.value = "";
    loading.value = true;
    try {
      const res = await deleteMut({ deleteOvertimeRuleId: Number(id), hard: false });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      toast.success("Aturan lembur berhasil dihapus");
      return true;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menghapus aturan lembur. Coba lagi.";
      toast.error(error.value);
      return false;
    } finally {
      loading.value = false;
    }
  }

  // Tambah banyak aturan sekaligus (satu per perusahaan). `items` = daftar OvertimeRuleInput.
  async function createOvertimeRuleBulk(items, notifyEmail = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await createBulkMut({ items, notifyEmail: notifyEmail?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const data = res?.data?.createOvertimeRuleBulk?.data;
      if (!data) throw new Error("Gagal menambah aturan lembur massal");
      if (data.queued) {
        toast.success("Permintaan sedang diproses di latar belakang.");
      } else {
        toast.success(`${data.count ?? 0} aturan lembur berhasil ditambahkan`);
      }
      return data;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menambah aturan lembur massal. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  // Ubah banyak aturan sekaligus. `items` = daftar OvertimeRuleBulkUpdateInput (tiap item wajib id).
  async function updateOvertimeRuleBulk(items, notifyEmail = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await updateBulkMut({ items, notifyEmail: notifyEmail?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const data = res?.data?.updateOvertimeRuleBulk?.data;
      if (!data) throw new Error("Gagal mengubah aturan lembur massal");
      if (data.queued) {
        toast.success("Permintaan sedang diproses di latar belakang.");
      } else {
        toast.success(`${data.count ?? 0} aturan lembur berhasil diperbarui`);
      }
      return data;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal mengubah aturan lembur massal. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  return {
    createOvertimeRule,
    editOvertimeRule,
    deleteOvertimeRule,
    createOvertimeRuleBulk,
    updateOvertimeRuleBulk,
    error,
    loading,
  };
}
