<script setup>
import { ClockIcon, PencilIcon, TrashIcon } from "@heroicons/vue/24/outline";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { PERM } from "../permissions";

defineProps({
  overtimeRules: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
});

const emit = defineEmits(["edit", "delete"]);

const auth = useAuthStore();

// Decimal tarif → format rupiah ringkas; "—" bila kosong.
function rupiah(v) {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return "Rp " + n.toLocaleString("id-ID");
}

// "HH:mm:ss" → "HH:mm" untuk tampilan ringkas.
function hhmm(t) {
  return t ? String(t).slice(0, 5) : null;
}

// Rentang jam "mulai – selesai"; "—" bila keduanya kosong.
function range(start, end) {
  if (!start && !end) return "—";
  return `${hhmm(start) || "—"} – ${hhmm(end) || "—"}`;
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="w-full text-left text-sm">
      <thead>
        <tr class="border-b border-mahir-border text-xs uppercase tracking-wide text-slate-400">
          <th class="px-4 py-3 font-semibold">Perusahaan</th>
          <th class="px-4 py-3 font-semibold">Tarif / Jam</th>
          <th class="px-4 py-3 font-semibold">Hari Kerja</th>
          <th class="px-4 py-3 font-semibold">Sabtu Kerja</th>
          <th class="px-4 py-3 font-semibold">Maks. Libur</th>
          <th class="px-4 py-3 text-center font-semibold">Aksi</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="loading && !overtimeRules.length">
          <td colspan="6" class="px-4 py-8 text-center text-slate-400">Memuat data…</td>
        </tr>
        <tr v-else-if="!overtimeRules.length">
          <td colspan="6" class="px-4 py-8 text-center text-slate-400">
            Tidak ada aturan lembur yang cocok.
          </td>
        </tr>
        <tr
          v-for="rule in overtimeRules"
          :key="rule.id"
          class="border-b border-mahir-border last:border-0 hover:bg-slate-50/60"
        >
          <td class="px-4 py-3">
            <div class="flex items-center gap-2.5">
              <span
                class="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-mahir-primary-soft text-mahir-primary"
              >
                <ClockIcon class="h-5 w-5" />
              </span>
              <div>
                <div class="text-[13.5px] font-semibold text-slate-800">
                  {{ rule.company?.name || "—" }}
                </div>
                <div class="text-[12px] text-mahir-muted">
                  <template v-if="(rule.excludedUnits || []).length">
                    Kecuali: {{ rule.excludedUnits.map((u) => u.name).join(", ") }}
                  </template>
                  <template v-else>Semua unit</template>
                </div>
              </div>
            </div>
          </td>
          <td class="px-4 py-3">
            <span class="font-semibold text-slate-800">{{ rupiah(rule.hourlyRate) }}</span>
          </td>
          <td class="px-4 py-3 text-slate-600">{{ range(rule.weekdayStart, rule.weekdayEnd) }}</td>
          <td class="px-4 py-3 text-slate-600">
            {{ range(rule.saturdayWorkdayStart, rule.saturdayWorkdayEnd) }}
          </td>
          <td class="px-4 py-3 text-slate-600">{{ hhmm(rule.offdayMaxEnd) || "—" }}</td>
          <td class="px-4 py-3">
            <div class="flex items-center justify-center gap-1.5">
              <button
                v-if="auth.can(PERM.EDIT)"
                class="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
                title="Edit"
                @click="emit('edit', rule)"
              >
                <PencilIcon class="h-4 w-4" />
              </button>
              <button
                v-if="auth.can(PERM.DELETE)"
                class="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-100"
                title="Hapus"
                @click="emit('delete', rule)"
              >
                <TrashIcon class="h-4 w-4" />
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
