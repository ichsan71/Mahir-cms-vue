import { ref, computed } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { LIST_SALARY_COMPONENT_TYPE } from "../graphql/salaryComponentType.queries";

// Picker komponen penggajian untuk ubah massal — TANPA filter isActive (agar
// komponen nonaktif pun bisa dipilih, mis. untuk diaktifkan kembali). Label
// opsi "Nama (KODE)".
export function useSalaryComponentTypePicker() {
  const search = ref("");

  const { result, loading } = useQuery(
    LIST_SALARY_COMPONENT_TYPE,
    () => ({ params: { search: search.value || null, page: 1, pageSize: 20 } }),
    { fetchPolicy: "cache-and-network" },
  );

  const options = computed(() =>
    (result.value?.listSalaryComponentType?.data?.results ?? []).map((c) => ({
      id: c.id,
      name: c.code ? `${c.name} (${c.code})` : c.name,
    })),
  );

  function setSearch(q) {
    search.value = q;
  }

  return { options, loading, setSearch };
}
