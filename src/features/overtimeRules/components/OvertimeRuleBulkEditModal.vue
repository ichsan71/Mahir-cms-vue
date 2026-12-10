<script setup>
// Ubah massal aturan lembur — pilih beberapa aturan yang sudah ada, lalu centang
// field yang ingin diubah. Hanya field tercentang yang dikirim; nilainya sama
// untuk semua aturan terpilih (updateOvertimeRuleBulk, OvertimeRuleBulkUpdateInput).
import { ref, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { VueDatePicker } from "@vuepic/vue-datepicker";
import "@vuepic/vue-datepicker/dist/main.css";
import { useOvertimeRuleSearch } from "../composables/useOvertimeRuleSearch";
import { useUnitSearch } from "@/features/units/composables/useUnitSearch";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
});

const emit = defineEmits(["update:open", "save"]);

// Picker aturan (dilabeli nama perusahaan) & unit.
const { options: ruleOptions, loading: ruleLoading, setSearch: setRuleSearch } = useOvertimeRuleSearch();
const { options: unitOptions, loading: unitLoading, setSearch: setUnitSearch } = useUnitSearch();

const ruleIds = ref([]); // id OvertimeRule terpilih

// Field yang bisa diubah massal. `on` = dicentang (ikut dikirim), `val` = nilainya.
const blankFields = () => ({
  hourlyRate: { on: false, val: "" },
  approvalDeadlineDays: { on: false, val: "" },
  weekdayStart: { on: false, val: null },
  weekdayEnd: { on: false, val: null },
  saturdayWorkdayStart: { on: false, val: null },
  saturdayWorkdayEnd: { on: false, val: null },
  offdayMaxEnd: { on: false, val: null },
  excludedUnitIds: { on: false, val: [] },
});

const fields = ref(blankFields());
const errors = ref({});

watch(
  () => props.open,
  (open) => {
    if (open) {
      ruleIds.value = [];
      fields.value = blankFields();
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
function toHHMMSS(t) {
  if (!t) return null;
  return String(t).length === 5 ? `${t}:00` : t;
}

function onSubmit() {
  const next = {};
  const ids = (ruleIds.value || []).map(toInt).filter((v) => v !== null);
  if (!ids.length) next.ruleIds = "Pilih minimal satu aturan.";

  const f = fields.value;
  const anyField = Object.values(f).some((x) => x.on);
  if (!anyField) next.fields = "Centang minimal satu field untuk diubah.";

  errors.value = next;
  if (Object.keys(next).length) return;

  // Hanya field tercentang yang disertakan.
  const changed = {};
  if (f.hourlyRate.on) changed.hourlyRate = toFloat(f.hourlyRate.val);
  if (f.approvalDeadlineDays.on) changed.approvalDeadlineDays = toInt(f.approvalDeadlineDays.val);
  if (f.weekdayStart.on) changed.weekdayStart = toHHMMSS(f.weekdayStart.val);
  if (f.weekdayEnd.on) changed.weekdayEnd = toHHMMSS(f.weekdayEnd.val);
  if (f.saturdayWorkdayStart.on) changed.saturdayWorkdayStart = toHHMMSS(f.saturdayWorkdayStart.val);
  if (f.saturdayWorkdayEnd.on) changed.saturdayWorkdayEnd = toHHMMSS(f.saturdayWorkdayEnd.val);
  if (f.offdayMaxEnd.on) changed.offdayMaxEnd = toHHMMSS(f.offdayMaxEnd.val);
  if (f.excludedUnitIds.on) {
    changed.excludedUnitIds = (f.excludedUnitIds.val || []).map(toInt).filter((v) => v !== null);
  }

  const items = ids.map((id) => ({ id, ...changed }));
  emit("save", { items });
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary disabled:bg-slate-50 disabled:text-slate-400";
const labelCls = "flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700";
const tpProps = { timePicker: true, is24: true, modelType: "HH:mm", format: "HH:mm", placeholder: "--:-- (24 jam)", autoApply: true };
</script>

<template>
  <BaseModal
    :open="open"
    title="Ubah Aturan Lembur Massal"
    size="lg"
    :loading="saving"
    submit-text="Terapkan Perubahan"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="mb-4 rounded-lg bg-mahir-primary/5 px-3 py-2.5 text-[12.5px] text-slate-600">
      Pilih aturan yang ingin diubah, lalu centang hanya field yang perlu diperbarui.
      Field yang tidak dicentang dibiarkan apa adanya.
    </div>

    <!-- Pilih aturan -->
    <div class="mb-4">
      <label class="mb-1 block text-sm font-medium text-slate-700">Aturan yang Diubah *</label>
      <SearchableSelect
        v-model="ruleIds"
        multiple
        :options="ruleOptions"
        :loading="ruleLoading"
        placeholder="Pilih aturan (per perusahaan)"
        search-placeholder="Cari perusahaan…"
        @search="setRuleSearch"
      />
      <p v-if="errors.ruleIds" class="mt-1 text-xs text-rose-500">{{ errors.ruleIds }}</p>
    </div>

    <div class="mb-1 text-[12px] font-semibold uppercase tracking-wide text-slate-400">Field yang Diubah</div>
    <p v-if="errors.fields" class="mb-2 text-xs text-rose-500">{{ errors.fields }}</p>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <div>
        <label :class="labelCls">
          <input v-model="fields.hourlyRate.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Tarif per Jam (Rp)
        </label>
        <input v-model="fields.hourlyRate.val" :disabled="!fields.hourlyRate.on" type="number" min="0" step="any" :class="[fieldCls, 'mt-1']" placeholder="mis. 25000" />
      </div>
      <div>
        <label :class="labelCls">
          <input v-model="fields.approvalDeadlineDays.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Batas Persetujuan (hari)
        </label>
        <input v-model="fields.approvalDeadlineDays.val" :disabled="!fields.approvalDeadlineDays.on" type="number" min="0" :class="[fieldCls, 'mt-1']" placeholder="0" />
      </div>

      <div>
        <label :class="labelCls">
          <input v-model="fields.weekdayStart.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Hari Kerja — Mulai
        </label>
        <div class="mt-1" :class="{ 'pointer-events-none opacity-50': !fields.weekdayStart.on }">
          <VueDatePicker v-model="fields.weekdayStart.val" v-bind="tpProps" />
        </div>
      </div>
      <div>
        <label :class="labelCls">
          <input v-model="fields.weekdayEnd.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Hari Kerja — Selesai
        </label>
        <div class="mt-1" :class="{ 'pointer-events-none opacity-50': !fields.weekdayEnd.on }">
          <VueDatePicker v-model="fields.weekdayEnd.val" v-bind="tpProps" />
        </div>
      </div>
      <div>
        <label :class="labelCls">
          <input v-model="fields.saturdayWorkdayStart.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Sabtu Kerja — Mulai
        </label>
        <div class="mt-1" :class="{ 'pointer-events-none opacity-50': !fields.saturdayWorkdayStart.on }">
          <VueDatePicker v-model="fields.saturdayWorkdayStart.val" v-bind="tpProps" />
        </div>
      </div>
      <div>
        <label :class="labelCls">
          <input v-model="fields.saturdayWorkdayEnd.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Sabtu Kerja — Selesai
        </label>
        <div class="mt-1" :class="{ 'pointer-events-none opacity-50': !fields.saturdayWorkdayEnd.on }">
          <VueDatePicker v-model="fields.saturdayWorkdayEnd.val" v-bind="tpProps" />
        </div>
      </div>
      <div>
        <label :class="labelCls">
          <input v-model="fields.offdayMaxEnd.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Maks. Selesai Hari Libur
        </label>
        <div class="mt-1" :class="{ 'pointer-events-none opacity-50': !fields.offdayMaxEnd.on }">
          <VueDatePicker v-model="fields.offdayMaxEnd.val" v-bind="tpProps" />
        </div>
      </div>

      <div class="md:col-span-2">
        <label :class="labelCls">
          <input v-model="fields.excludedUnitIds.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Unit Dikecualikan
        </label>
        <div class="mt-1" :class="{ 'pointer-events-none opacity-50': !fields.excludedUnitIds.on }">
          <SearchableSelect
            v-model="fields.excludedUnitIds.val"
            multiple
            :options="unitOptions"
            :loading="unitLoading"
            placeholder="Pilih unit yang dikecualikan"
            search-placeholder="Cari unit…"
            @search="setUnitSearch"
          />
        </div>
        <p class="mt-1 text-[12px] text-mahir-muted">
          Mengganti daftar unit dikecualikan untuk semua aturan terpilih. Centang tapi biarkan kosong = hapus pengecualian.
        </p>
      </div>
    </div>
  </BaseModal>
</template>
