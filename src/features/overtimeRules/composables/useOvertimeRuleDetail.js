import { computed, unref } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { GET_OVERTIME_RULE } from "../graphql/overtimeRule.queries";

// Layer logika detail aturan lembur: ambil satu aturan berdasarkan id.
// `id` boleh berupa ref/computed agar reaktif terhadap perubahan.
export function useOvertimeRuleDetail(id) {
  const getOvertimeRuleId = computed(() => {
    const raw = unref(id);
    const n = Number(raw);
    return Number.isInteger(n) && n > 0 ? n : null;
  });

  const { result, loading, error, refetch } = useQuery(
    GET_OVERTIME_RULE,
    () => ({ getOvertimeRuleId: getOvertimeRuleId.value }),
    () => ({ enabled: getOvertimeRuleId.value !== null, fetchPolicy: "cache-and-network" }),
  );

  const overtimeRule = computed(() => result.value?.getOvertimeRule?.data ?? null);

  return { overtimeRule, loading, error, refetch };
}
