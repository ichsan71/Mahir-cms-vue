import { computed } from "vue";
import { useChangeLogChoices } from "./useChangeLogChoices";

// Fallback bila pilihan APP_NAME gagal dimuat / tak ada yang cocok.
const FALLBACK = "Mahir";

// Nilai appName untuk aplikasi MAHIR dari changeLogChoices(APP_NAME):
// { label: "MAHIR", value: "Mahir" } → yang dikirim ke backend = "Mahir".
export function useMahirAppName() {
  const { options, loading } = useChangeLogChoices("APP_NAME");

  const option = computed(
    () => options.value.find((o) => String(o.code).trim().toUpperCase() === "MAHIR") ?? null,
  );

  const appName = computed(() => option.value?.value ?? FALLBACK);
  const appLabel = computed(() => option.value?.label ?? FALLBACK);
  // Siap dipakai setelah pilihan selesai dimuat (cegah query ganda).
  const ready = computed(() => !loading.value);

  return { appName, appLabel, ready };
}
