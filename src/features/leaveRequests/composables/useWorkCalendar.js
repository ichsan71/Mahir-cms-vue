import { computed } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { GET_MY_WORK_PATTERN, LIST_HOLIDAY } from "../graphql/leaveCalendar.queries";
import { useAuthStore } from "@/features/auth/stores/auth.store";

// Format Date lokal → "YYYY-MM-DD" (tanpa geser zona waktu dari toISOString).
function ymd(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Nilai tanggal ("2026-07-15" atau ISO) → kunci "YYYY-MM-DD".
function dateKey(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : ymd(d);
}

// Nama hari (`weekdayDisplay` mis. "Senin"/"Monday") → indeks getDay() JS
// (0=Minggu .. 6=Sabtu). Mendukung label Inggris & Indonesia.
const WEEKDAY_TO_DOW = {
  SUNDAY: 0, MINGGU: 0, AHAD: 0,
  MONDAY: 1, SENIN: 1,
  TUESDAY: 2, SELASA: 2,
  WEDNESDAY: 3, RABU: 3,
  THURSDAY: 4, KAMIS: 4,
  FRIDAY: 5, JUMAT: 5, "JUM'AT": 5,
  SATURDAY: 6, SABTU: 6,
};

// Backend memakai `weekday` berupa Int (konvensi Django: 0=Senin .. 6=Minggu),
// jadi utamakan `weekdayDisplay` (nama hari, andal) dan jadikan integer fallback.
const INT_TO_DOW = { 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 0 };

function dowOf(detail) {
  const name = String(detail?.weekdayDisplay ?? "").toUpperCase().trim();
  if (WEEKDAY_TO_DOW[name] != null) return WEEKDAY_TO_DOW[name];
  const n = Number(detail?.weekday);
  if (Number.isInteger(n) && INT_TO_DOW[n] != null) return INT_TO_DOW[n];
  return undefined;
}

// Layer logika "hari kerja" untuk pengajuan cuti: menggabungkan POLA KERJA
// karyawan (hari kerja per weekday) dengan HARI LIBUR (tanggal merah) sehingga
// akhir pekan & libur tidak ikut dihitung sebagai hari cuti.
//
// `rangeRef` = ref/computed { start, end } ("YYYY-MM-DD") menandai rentang yang
// butuh data libur (gabungan bulan yang tampil + rentang terpilih). `enabledRef`
// = ref/computed boolean untuk menunda fetch hingga modal dibuka.
export function useWorkCalendar(rangeRef, enabledRef) {
  const auth = useAuthStore();

  const { result: empResult, loading: empLoading } = useQuery(
    GET_MY_WORK_PATTERN,
    () => ({ getEmployeeId: auth.employee?.id ?? null }),
    () => ({ enabled: !!auth.employee?.id && (enabledRef?.value ?? true), fetchPolicy: "cache-first" }),
  );

  const employee = computed(() => empResult.value?.getEmployee?.data ?? null);
  const workPattern = computed(() => employee.value?.workPattern ?? null);

  // Himpunan indeks hari-KERJA (getDay) dari pola kerja. null = pola tak tersedia
  // → fallback Senin–Jumat.
  const workingDows = computed(() => {
    const details = workPattern.value?.details ?? [];
    if (!details.length) return null;
    const s = new Set();
    for (const d of details) {
      const dow = dowOf(d);
      if (dow == null) continue;
      if (d.isWorkday) s.add(dow);
    }
    return s;
  });

  function isWorkingWeekday(dow) {
    const w = workingDows.value;
    if (!w) return dow !== 0 && dow !== 6; // default: akhir pekan = libur
    return w.has(dow);
  }

  // Hari libur pada rentang aktif, dipetakan per tanggal.
  const { result: holidayResult, loading: holidayLoading } = useQuery(
    LIST_HOLIDAY,
    () => ({
      params: {
        page: 1,
        pageSize: 200,
        dateGte: rangeRef.value?.start || null,
        dateLte: rangeRef.value?.end || null,
        // Tak memfilter companyIds: libur nasional (mis. Natal) sering global
        // (tanpa company), jadi filter per-perusahaan malah menyembunyikannya.
      },
    }),
    () => ({
      enabled: !!rangeRef.value?.start && !!rangeRef.value?.end && (enabledRef?.value ?? true),
      fetchPolicy: "cache-and-network",
    }),
  );

  const holidayByDate = computed(() => {
    const m = new Map();
    for (const h of holidayResult.value?.listHoliday?.data?.results ?? []) {
      const k = dateKey(h.date);
      if (k) m.set(k, h);
    }
    return m;
  });

  function holidayOn(key) {
    return holidayByDate.value.get(key) || null;
  }
  function isHoliday(key) {
    return holidayByDate.value.has(key);
  }

  // Hari kerja = bukan libur DAN weekday-nya hari kerja menurut pola.
  function isWorkingDay(key) {
    if (!key) return false;
    if (isHoliday(key)) return false;
    return isWorkingWeekday(new Date(`${key}T00:00:00`).getDay());
  }

  // Jumlah hari kerja dalam rentang (inklusif). Akhir pekan/non-kerja & libur
  // tidak dihitung.
  function countWorkingDays(startKey, endKey) {
    if (!startKey) return 0;
    const cur = new Date(`${startKey}T00:00:00`);
    const last = new Date(`${(endKey || startKey)}T00:00:00`);
    if (Number.isNaN(cur.getTime()) || Number.isNaN(last.getTime()) || last < cur) return 0;
    let n = 0;
    let guard = 0;
    while (cur <= last && guard < 800) {
      if (isWorkingDay(ymd(cur))) n += 1;
      cur.setDate(cur.getDate() + 1);
      guard += 1;
    }
    return n;
  }

  const loading = computed(() => empLoading.value || holidayLoading.value);
  const hasWorkPattern = computed(() => !!workPattern.value);

  return {
    workPattern,
    hasWorkPattern,
    isWorkingWeekday,
    isWorkingDay,
    isHoliday,
    holidayOn,
    countWorkingDays,
    loading,
  };
}
