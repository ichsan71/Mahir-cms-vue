<script setup>
// Tambah massal aturan lembur — satu konfigurasi diterapkan ke BANYAK perusahaan
// sekaligus (createOvertimeRuleBulk). Tiap perusahaan terpilih menghasilkan satu
// OvertimeRuleInput dengan field bersama yang sama.
import { ref, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { VueDatePicker } from "@vuepic/vue-datepicker";
import "@vuepic/vue-datepicker/dist/main.css";
import { useCompanySearch } from "@/features/companies/composables/useCompanySearch";
import { useUnitSearch } from "@/features/units/composables/useUnitSearch";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
});

const emit = defineEmits(["update:open", "save"]);

const { options: companyOptions, loading: companyLoading, setSearch: setCompanySearch } = useCompanySearch();
const { options: unitOptions, loading: unitLoading, setSearch: setUnitSearch } = useUnitSearch();
const companySelected = ref([]);
const unitSelected = ref([]);

const blank = () => ({
  companyIds: [],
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
const errors = ref({});

watch(
  () => props.open,
  (open) => {
    if (open) {
      form.value = blank();
      companySelected.value = [];
      unitSelected.value = [];
      errors.value = {};
    }
  },
);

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
function toHHMMSS(t) {
  if (!t) return null;
  return String(t).length === 5 ? `${t}:00` : t;
}

function onSubmit() {
  const f = form.value;
  const companyIds = (f.companyIds || []).map(toInt).filter((v) => v !== null);
  if (!companyIds.length) {
    errors.value = { companyIds: "Pilih minimal satu perusahaan." };
    return;
  }
  const shared = {
    hourlyRate: toFloat(f.hourlyRate),
    weekdayStart: toHHMMSS(f.weekdayStart),
    weekdayEnd: toHHMMSS(f.weekdayEnd),
    saturdayWorkdayStart: toHHMMSS(f.saturdayWorkdayStart),
    saturdayWorkdayEnd: toHHMMSS(f.saturdayWorkdayEnd),
    offdayMaxEnd: toHHMMSS(f.offdayMaxEnd),
    approvalDeadlineDays: toInt(f.approvalDeadlineDays),
    excludedUnitIds: (f.excludedUnitIds || []).map(toInt).filter((v) => v !== null),
  };
  // Satu item OvertimeRuleInput per perusahaan terpilih.
  const items = companyIds.map((companyId) => ({ companyId, ...shared }));
  emit("save", { items });
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <BaseModal
    :open="open"
    title="Tambah Aturan Lembur Massal"
    size="lg"
    :loading="saving"
    submit-text="Tambah untuk Semua"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="mb-4 rounded-lg bg-mahir-primary/5 px-3 py-2.5 text-[12.5px] text-slate-600">
      Konfigurasi di bawah akan dibuat sebagai <b>satu aturan untuk tiap perusahaan</b> yang dipilih.
    </div>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div class="md:col-span-2">
        <label :class="labelCls">Perusahaan * (bisa lebih dari satu)</label>
        <SearchableSelect
          v-model="form.companyIds"
          multiple
          :selected="companySelected"
          :options="companyOptions"
          :loading="companyLoading"
          placeholder="Pilih perusahaan"
          search-placeholder="Cari perusahaan…"
          @search="setCompanySearch"
        />
        <p v-if="errors.companyIds" class="mt-1 text-xs text-rose-500">{{ errors.companyIds }}</p>
      </div>

      <div>
        <label :class="labelCls">Tarif per Jam (Rp)</label>
        <input v-model="form.hourlyRate" type="number" min="0" step="any" :class="fieldCls" placeholder="mis. 25000" />
      </div>
      <div>
        <label :class="labelCls">Batas Persetujuan (hari)</label>
        <input v-model="form.approvalDeadlineDays" type="number" min="0" :class="fieldCls" placeholder="0" />
      </div>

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
          Berlaku sama untuk semua perusahaan terpilih. Kosongkan bila mencakup seluruh unit.
        </p>
      </div>
    </div>
  </BaseModal>
</template>
