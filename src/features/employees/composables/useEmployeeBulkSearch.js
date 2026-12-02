import { ref, computed } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { LIST_EMPLOYEE_BULK } from "../graphql/access.queries";

// Pencarian karyawan untuk modal "Ubah Massal" (shell banyak section). Selain
// { id, name } untuk SearchableSelect, mengembalikan `accounts` yang memuat id
// akun user, status aktif, dan daftar group saat ini — dipakai lintas section
// (mis. Hak Akses butuh userId & group existing). Mirror pola useEmployeeSearch.
export function useEmployeeBulkSearch() {
  const search = ref("");

  const { result, loading } = useQuery(
    LIST_EMPLOYEE_BULK,
    () => ({ params: { search: search.value || null, page: 1, pageSize: 10 } }),
    { fetchPolicy: "cache-and-network" },
  );

  // Data karyawan + info akun. userId dipaksa Number (Int! di GraphQL; id sering
  // kembali sebagai string). `groups` = group user saat ini ({id,name}).
  const accounts = computed(() =>
    (result.value?.listEmployee?.data?.results ?? []).map((e) => {
      const n = Number(e.user?.id);
      return {
        id: e.id,
        name: e.fullName,
        userId: Number.isInteger(n) && n > 0 ? n : null,
        isActive: e.user?.isActive ?? false,
        groups: (e.user?.groups ?? []).map((g) => ({ id: Number(g.id), name: g.name })),
      };
    }),
  );

  // Bentuk ringkas untuk SearchableSelect.
  const options = computed(() => accounts.value.map((a) => ({ id: a.id, name: a.name })));

  function setSearch(q) {
    search.value = q;
  }

  return { options, accounts, loading, setSearch };
}
