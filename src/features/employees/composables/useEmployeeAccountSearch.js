import { ref, computed } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { LIST_EMPLOYEE_ACCOUNT } from "../graphql/access.queries";

// Pencarian karyawan untuk fitur "Ubah Email Massal". Selain { id, name } untuk
// SearchableSelect, mengembalikan `accounts` yang memuat id akun user & email
// terkini per karyawan (dibutuhkan mutation adminChangeEmailBulk & untuk
// menampilkan email saat ini). Mirror pola useEmployeeSearch.
export function useEmployeeAccountSearch() {
  const search = ref("");

  const { result, loading } = useQuery(
    LIST_EMPLOYEE_ACCOUNT,
    () => ({ params: { search: search.value || null, page: 1, pageSize: 10 } }),
    { fetchPolicy: "cache-and-network" },
  );

  // Data karyawan + info akun (userId, email, status aktif).
  // userId dipaksa Number: AdminChangeEmailInput.userId bertipe Int! (GraphQL id
  // sering kembali sebagai string).
  const accounts = computed(() =>
    (result.value?.listEmployee?.data?.results ?? []).map((e) => {
      const n = Number(e.user?.id);
      return {
        id: e.id,
        name: e.fullName,
        userId: Number.isInteger(n) && n > 0 ? n : null,
        email: e.user?.email ?? "",
        isActive: e.user?.isActive ?? false,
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
