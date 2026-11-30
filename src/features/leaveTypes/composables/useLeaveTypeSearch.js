import { ref, computed } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { LIST_LEAVE_TYPE } from "../graphql/leaveType.queries";

// Pencarian tipe cuti untuk pilihan `leaveTypeId` — reaktif terhadap kata kunci
// via param `search` pada listLeaveType.
// Opsi:
//  • `filter`  predikat (type) => boolean untuk menyaring hasil di sisi klien,
//    mis. modal cuti biasa hanya menampilkan tipe non-"izin di jam kerja"
//    (needClockIn & needFieldVisit keduanya false). Backend tak punya param ini.
//  • `pageSize` diperbesar saat memakai filter agar hasil tak terpotong halaman.
export function useLeaveTypeSearch({ filter = null, pageSize = 10 } = {}) {
  const search = ref("");

  const { result, loading } = useQuery(
    LIST_LEAVE_TYPE,
    () => ({ params: { search: search.value || null, page: 1, pageSize } }),
    { fetchPolicy: "cache-and-network" },
  );

  const options = computed(() => {
    const list = result.value?.listLeaveType?.data?.results ?? [];
    return typeof filter === "function" ? list.filter(filter) : list;
  });

  function setSearch(q) {
    search.value = q;
  }

  return { options, loading, setSearch };
}
