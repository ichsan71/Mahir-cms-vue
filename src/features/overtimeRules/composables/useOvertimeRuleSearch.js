import { ref, computed } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { LIST_OVERTIME_RULE } from "../graphql/overtimeRule.queries";

// Pencarian aturan lembur untuk picker (mis. ubah massal). Reaktif terhadap kata
// kunci via param `search`; opsi dilabeli nama perusahaan aturan tsb.
export function useOvertimeRuleSearch() {
  const search = ref("");

  const { result, loading } = useQuery(
    LIST_OVERTIME_RULE,
    () => ({ params: { search: search.value || null, page: 1, pageSize: 20 } }),
    { fetchPolicy: "cache-and-network" },
  );

  const options = computed(() =>
    (result.value?.listOvertimeRule?.data?.results ?? []).map((r) => ({
      id: r.id,
      name: r.company?.name || `Aturan #${r.id}`,
    })),
  );

  function setSearch(q) {
    search.value = q;
  }

  return { options, loading, setSearch };
}
