import { ref, computed } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { LIST_PAYROLL_MANDATORY_APPROVER } from "../graphql/payrollMandatoryApprover.queries";

// Pencarian approver wajib penggajian untuk picker (mis. ubah massal). Reaktif
// terhadap kata kunci via param `search`; opsi dilabeli "Nama Karyawan · Perusahaan".
export function usePayrollMandatoryApproverSearch() {
  const search = ref("");

  const { result, loading } = useQuery(
    LIST_PAYROLL_MANDATORY_APPROVER,
    () => ({ params: { search: search.value || null, page: 1, pageSize: 20 } }),
    { fetchPolicy: "cache-and-network" },
  );

  const options = computed(() =>
    (result.value?.listPayrollMandatoryApprover?.data?.results ?? []).map((r) => {
      const who = r.employee?.fullName || `Approver #${r.id}`;
      const where = r.company?.name ? ` · ${r.company.name}` : "";
      const unit = r.unit?.name ? ` (${r.unit.name})` : "";
      return { id: r.id, name: `${who}${where}${unit}` };
    }),
  );

  function setSearch(q) {
    search.value = q;
  }

  return { options, loading, setSearch };
}
