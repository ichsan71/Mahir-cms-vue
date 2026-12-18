import { computed, unref } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { CHANGELOG_CHOICES } from "../graphql/changelog.queries";

// Pilihan field changelog dari `changeLogChoices(group)`.
// group (ChangeLogChoiceGroup): "CHANGE_TYPE" | "PLATFORM" | "APP_NAME".
// Respon: [{ label: "FIX", value: "Fix" }, ...].
//
// PENTING — BERBEDA dari useEnumChoices/useInfraChoices: backend changelog
// (Django choices) memvalidasi & menyimpan `value` ("Fix", "Android", "Mahir").
// Mengirim `label` ("FIX") ditolak: `"FIX" is not a valid choice`.
// Jadi yang DIKIRIM sekaligus DITAMPILKAN = `value`.
export function useChangeLogChoices(group) {
  const { result, loading } = useQuery(
    CHANGELOG_CHOICES,
    () => ({ group: unref(group) }),
    () => ({ fetchPolicy: "cache-first", enabled: !!unref(group) }),
  );

  const options = computed(() =>
    (result.value?.changeLogChoices ?? []).map((e) => ({
      value: e.value,
      label: e.value ?? e.label,
      code: e.label, // nama enum, mis. "MAHIR" — untuk pencocokan saja
    })),
  );

  return { options, loading };
}
