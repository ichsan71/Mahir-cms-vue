import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import {
  CREATE_HOLIDAY,
  EDIT_HOLIDAY,
  DELETE_HOLIDAY,
  CREATE_HOLIDAY_BULK,
  UPDATE_HOLIDAY_BULK,
} from "../graphql/holiday.queries";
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

// Layer logika tambah/ubah/hapus hari libur. Pemanggil (view) bertanggung jawab
// memuat ulang daftar (refetch) setelah sukses — karena LIST_HOLIDAY memakai
// variabel rentang tanggal per tahun.
export function useHolidayForm() {
  const toast = useToastStore();
  const error = ref("");
  const loading = ref(false);

  const { mutate: createMut } = useMutation(CREATE_HOLIDAY);
  const { mutate: editMut } = useMutation(EDIT_HOLIDAY);
  const { mutate: deleteMut } = useMutation(DELETE_HOLIDAY);
  const { mutate: createBulkMut } = useMutation(CREATE_HOLIDAY_BULK);
  const { mutate: updateBulkMut } = useMutation(UPDATE_HOLIDAY_BULK);

  async function createHoliday(input) {
    error.value = "";
    loading.value = true;
    try {
      const res = await createMut({ input });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const created = res?.data?.createHoliday?.data;
      if (!created) throw new Error("Gagal menambah hari libur");
      toast.success(`Hari libur "${created.name}" berhasil ditambahkan`);
      return created;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menambah hari libur. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function editHoliday(id, input) {
    error.value = "";
    loading.value = true;
    try {
      const res = await editMut({ editHolidayId: Number(id), input });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const updated = res?.data?.editHoliday?.data;
      if (!updated) throw new Error("Gagal mengubah hari libur");
      toast.success(`Hari libur "${updated.name}" berhasil diperbarui`);
      return updated;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal mengubah hari libur. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  // Soft delete: `hard` selalu false sesuai kebijakan.
  async function deleteHoliday(id) {
    error.value = "";
    loading.value = true;
    try {
      const res = await deleteMut({ deleteHolidayId: Number(id), hard: false });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      toast.success("Hari libur berhasil dihapus");
      return true;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menghapus hari libur. Coba lagi.";
      toast.error(error.value);
      return false;
    } finally {
      loading.value = false;
    }
  }

  // Tambah banyak hari libur sekaligus. `items` = daftar HolidayInput.
  async function createHolidayBulk(items, notifyEmail = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await createBulkMut({ items, notifyEmail: notifyEmail?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const data = res?.data?.createHolidayBulk?.data;
      if (!data) throw new Error("Gagal menambah hari libur massal");
      if (data.queued) {
        toast.success("Permintaan sedang diproses di latar belakang.");
      } else {
        toast.success(`${data.count ?? 0} hari libur berhasil ditambahkan`);
      }
      return data;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal menambah hari libur massal. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  // Ubah banyak hari libur sekaligus. `items` = daftar HolidayBulkUpdateInput (tiap item wajib id).
  async function updateHolidayBulk(items, notifyEmail = null) {
    error.value = "";
    loading.value = true;
    try {
      const res = await updateBulkMut({ items, notifyEmail: notifyEmail?.trim() || null });
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      const data = res?.data?.updateHolidayBulk?.data;
      if (!data) throw new Error("Gagal mengubah hari libur massal");
      if (data.queued) {
        toast.success("Permintaan sedang diproses di latar belakang.");
      } else {
        toast.success(`${data.count ?? 0} hari libur berhasil diperbarui`);
      }
      return data;
    } catch (e) {
      error.value = cleanMessage(e) || "Gagal mengubah hari libur massal. Coba lagi.";
      toast.error(error.value);
      return null;
    } finally {
      loading.value = false;
    }
  }

  return {
    createHoliday,
    editHoliday,
    deleteHoliday,
    createHolidayBulk,
    updateHolidayBulk,
    error,
    loading,
  };
}
