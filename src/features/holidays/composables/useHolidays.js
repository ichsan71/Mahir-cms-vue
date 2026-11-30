import { computed } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { LIST_HOLIDAY } from "../graphql/holiday.queries";

// Nilai tanggal ("2026-12-25" atau ISO) → kunci "YYYY-MM-DD".
function dateKey(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Layer logika hari libur untuk satu tahun (kalender tahunan). `yearRef` =
// ref/computed berisi angka tahun; data dimuat untuk 1 Jan – 31 Des tahun itu.
export function useHolidays(yearRef) {
  const { result, loading, refetch } = useQuery(
    LIST_HOLIDAY,
    () => ({
      params: {
        page: 1,
        pageSize: 500, // cukup untuk satu tahun
        dateGte: `${yearRef.value}-01-01`,
        dateLte: `${yearRef.value}-12-31`,
      },
    }),
    { fetchPolicy: "cache-and-network" },
  );

  const holidays = computed(() => result.value?.listHoliday?.data?.results ?? []);

  // Peta "YYYY-MM-DD" → holiday (untuk lookup cepat per sel kalender).
  const holidayByDate = computed(() => {
    const m = new Map();
    for (const h of holidays.value) {
      const k = dateKey(h.date);
      if (k) m.set(k, h);
    }
    return m;
  });

  // Daftar terurut berdasarkan tanggal (untuk panel daftar).
  const sortedHolidays = computed(() =>
    [...holidays.value].sort((a, b) => dateKey(a.date).localeCompare(dateKey(b.date))),
  );

  return { holidays, holidayByDate, sortedHolidays, loading, refetch, dateKey };
}
