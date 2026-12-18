import { ref } from "vue";
import { useMutation } from "@vue/apollo-composable";
import { CREATE_CHANGELOG, EDIT_CHANGELOG, DELETE_CHANGELOG } from "../graphql/changelog.queries";
import { useToastStore } from "@/stores/toast.store";

// Bersihkan prefix teknis dari pesan error GraphQL/Apollo.
function cleanMessage(e) {
  const raw = e?.graphQLErrors?.[0]?.message || e?.networkError?.message || e?.message || "";
  return raw.replace(/^GraphQL error:\s*/i, "").trim();
}

// Layer logika tambah/ubah/hapus changelog. Daftar dimuat ulang lewat
// refetchQueries ListChangeLog setelah sukses.
export function useChangelogForm() {
  const toast = useToastStore();
  const loading = ref(false);
  const refetch = { refetchQueries: ["ListChangeLog"], awaitRefetchQueries: true };

  const { mutate: createMut } = useMutation(CREATE_CHANGELOG, refetch);
  const { mutate: editMut } = useMutation(EDIT_CHANGELOG, refetch);
  const { mutate: deleteMut } = useMutation(DELETE_CHANGELOG, refetch);

  async function run(fn, successMsg, failMsg) {
    loading.value = true;
    try {
      const res = await fn();
      if (res?.errors?.length) throw new Error(res.errors[0].message);
      toast.success(successMsg(res));
      return res;
    } catch (e) {
      toast.error(cleanMessage(e) || failMsg);
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function createChangelog(input) {
    const res = await run(
      () => createMut({ input }),
      (r) => `Changelog "${r?.data?.createChangeLog?.data?.title ?? input.title}" berhasil ditambahkan`,
      "Gagal menambah changelog. Coba lagi.",
    );
    return res?.data?.createChangeLog?.data ?? null;
  }

  async function editChangelog(id, input) {
    const res = await run(
      () => editMut({ editChangeLogId: Number(id), input }),
      (r) => `Changelog "${r?.data?.editChangeLog?.data?.title ?? input.title}" berhasil diperbarui`,
      "Gagal mengubah changelog. Coba lagi.",
    );
    return res?.data?.editChangeLog?.data ?? null;
  }

  // Soft delete: `hard` selalu false.
  async function deleteChangelog(id) {
    const res = await run(
      () => deleteMut({ deleteChangeLogId: Number(id), hard: false }),
      () => "Changelog berhasil dihapus",
      "Gagal menghapus changelog. Coba lagi.",
    );
    return !!res;
  }

  return { createChangelog, editChangelog, deleteChangelog, loading };
}
