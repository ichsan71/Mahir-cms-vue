<script setup>
// Form tambah/ubah aturan lembur — kontrak OvertimeRuleInput.
import { ref, computed, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { VueDatePicker } from "@vuepic/vue-datepicker";
import "@vuepic/vue-datepicker/dist/main.css";
import { useCompanySearch } from "@/features/companies/composables/useCompanySearch";
import { useUnitSearch } from "@/features/units/composables/useUnitSearch";
import { useOvertimeRuleDetail } from "../composables/useOvertimeRuleDetail";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  // Aturan lembur yang sedang diubah (baris list). null = mode tambah.
  overtimeRule: { type: Object, default: null },
});

const emit = defineEmits(["update:open", "save"]);

const isEdit = computed(() => !!props.overtimeRule?.id);

// Saat edit, ambil data lengkap via getOvertimeRule.
const editId = computed(() => (props.open && props.overtimeRule?.id ? props.overtimeRule.id : null));
const { overtimeRule: fullRule } = useOvertimeRuleDetail(editId);

// Pencarian perusahaan (tunggal) & unit (multi, untuk pengecualian).
const { options: companyOptions, loading: companyLoading, setSearch: setCompanySearch } = useCompanySearch();
const { options: unitOptions, loading: unitLoading, setSearch: setUnitSearch } = useUnitSearch();
const companySelected = ref(null);
const unitSelected = ref([]);

const blank = () => ({
  companyId: "",
  hourlyRate: "",
  weekdayStart: null,
  weekdayEnd: null,
  saturdayWorkdayStart: null,
  saturdayWorkdayEnd: null,
  offdayMaxEnd: null,
  approvalDeadlineDays: "",
  excludedUnitIds: [],
});

const form = ref(blank());

// Angka → string untuk input ("" bila kosong; 0 tetap tampil).
function toNumStr(v) {
  return v === null || v === undefined ? "" : String(v);
}

// "HH:mm:ss" (dari backend) → "HH:mm" untuk VueDatePicker time-picker.
function toHHMM(t) {
  return t ? String(t).slice(0, 5) : null;
}

function fillForm() {
  // Utamakan data lengkap dari getOvertimeRule; fallback ke baris list.
  const s = fullRule.value ?? props.overtimeRule;
  if (props.overtimeRule?.id && s) {
    const units = s.excludedUnits ?? [];
    form.value = {
      companyId: s.company?.id ?? "",
      hourlyRate: toNumStr(s.hourlyRate),
      weekdayStart: toHHMM(s.weekdayStart),
      weekdayEnd: toHHMM(s.weekdayEnd),
      saturdayWorkdayStart: toHHMM(s.saturdayWorkdayStart),
      saturdayWorkdayEnd: toHHMM(s.saturdayWorkdayEnd),
      offdayMaxEnd: toHHMM(s.offdayMaxEnd),
      approvalDeadlineDays: toNumStr(s.approvalDeadlineDays),
      excludedUnitIds: units.map((u) => u.id),
    };
    companySelected.value = s.company ?? null;
    unitSelected.value = units;
  } else {
    form.value = blank();
    companySelected.value = null;
    unitSelected.value = [];
  }
}

watch(() => props.open, (open) => open && fillForm());
watch(() => props.overtimeRule, () => props.open && fillForm());
// Data lengkap tiba async → prefill ulang.
watch(fullRule, () => props.open && fillForm());

// Konversi angka → tipe backend, null bila kosong/tidak valid.
function toInt(v) {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isInteger(n) ? n : null;
}
function toFloat(v) {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
// VueDatePicker time-picker menghasilkan "HH:mm"; backend mengharapkan "HH:mm:ss".
// Tambahkan ":00" bila detik belum ada; kosong → null.
function toHHMMSS(t) {
  if (!t) return null;
  return String(t).length === 5 ? `${t}:00` : t;
}

function onSubmit() {
  const f = form.value;
  const input = {
    companyId: toInt(f.companyId),
    hourlyRate: toFloat(f.hourlyRate),
    weekdayStart: toHHMMSS(f.weekdayStart),
    weekdayEnd: toHHMMSS(f.weekdayEnd),
    saturdayWorkdayStart: toHHMMSS(f.saturdayWorkdayStart),
    saturdayWorkdayEnd: toHHMMSS(f.saturdayWorkdayEnd),
    offdayMaxEnd: toHHMMSS(f.offdayMaxEnd),
    approvalDeadlineDays: toInt(f.approvalDeadlineDays),
    excludedUnitIds: (f.excludedUnitIds || []).map(toInt).filter((v) => v !== null),
  };
  emit("save", { id: props.overtimeRule?.id ?? null, input });
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <BaseModal
    :open="open"
    :title="isEdit ? 'Edit Aturan Lembur' : 'Tambah Aturan Lembur'"
    size="lg"
    :loading="saving"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div>
        <label :class="labelCls">Perusahaan *</label>
        <SearchableSelect
          v-model="form.companyId"
          :selected="companySelected"
          :options="companyOptions"
          :loading="companyLoading"
          placeholder="Pilih perusahaan"
          search-placeholder="Cari perusahaan…"
          @search="setCompanySearch"
        />
      </div>
      <div>
        <label :class="labelCls">Tarif per Jam (Rp)</label>
        <input v-model="form.hourlyRate" type="number" min="0" step="any" :class="fieldCls" placeholder="mis. 25000" />
      </div>

      <!-- Jendela jam lembur per tipe hari -->
      <div>
        <label :class="labelCls">Hari Kerja — Mulai</label>
        <VueDatePicker v-model="form.weekdayStart" time-picker :is-24="true" model-type="HH:mm" format="HH:mm" placeholder="--:-- (24 jam)" auto-apply />
      </div>
      <div>
        <label :class="labelCls">Hari Kerja — Selesai</label>
        <VueDatePicker v-model="form.weekdayEnd" time-picker :is-24="true" model-type="HH:mm" format="HH:mm" placeholder="--:-- (24 jam)" auto-apply />
      </div>
      <div>
        <label :class="labelCls">Sabtu Kerja — Mulai</label>
        <VueDatePicker v-model="form.saturdayWorkdayStart" time-picker :is-24="true" model-type="HH:mm" format="HH:mm" placeholder="--:-- (24 jam)" auto-apply />
      </div>
      <div>
        <label :class="labelCls">Sabtu Kerja — Selesai</label>
        <VueDatePicker v-model="form.saturdayWorkdayEnd" time-picker :is-24="true" model-type="HH:mm" format="HH:mm" placeholder="--:-- (24 jam)" auto-apply />
      </div>
      <div>
        <label :class="labelCls">Maks. Selesai Hari Libur</label>
        <VueDatePicker v-model="form.offdayMaxEnd" time-picker :is-24="true" model-type="HH:mm" format="HH:mm" placeholder="--:-- (24 jam)" auto-apply />
      </div>
      <div>
        <label :class="labelCls">Batas Persetujuan (hari)</label>
        <input v-model="form.approvalDeadlineDays" type="number" min="0" :class="fieldCls" placeholder="0" />
      </div>

      <div class="md:col-span-2">
        <label :class="labelCls">Unit Dikecualikan</label>
        <SearchableSelect
          v-model="form.excludedUnitIds"
          multiple
          :selected="unitSelected"
          :options="unitOptions"
          :loading="unitLoading"
          placeholder="Pilih unit yang dikecualikan (opsional)"
          search-placeholder="Cari unit…"
          @search="setUnitSearch"
        />
        <p class="mt-1 text-[12px] text-mahir-muted">
          Kosongkan jika aturan berlaku untuk seluruh unit pada perusahaan ini.
        </p>
      </div>
    </div>
  </BaseModal>
</template>
