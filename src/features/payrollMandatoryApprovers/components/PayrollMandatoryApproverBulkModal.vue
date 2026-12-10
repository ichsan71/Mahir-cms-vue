<script setup>
// Tambah massal approver wajib — susun RANTAI persetujuan untuk satu
// perusahaan/unit sekaligus: pilih perusahaan (+unit opsional) sekali, lalu
// tambahkan beberapa baris approver (karyawan + urutan). Tiap baris menghasilkan
// satu PayrollMandatoryApproverInput → createPayrollMandatoryApproverBulk.
import { ref, watch, computed } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useCompanySearch } from "@/features/companies/composables/useCompanySearch";
import { useUnitSearch } from "@/features/units/composables/useUnitSearch";
import { useEmployeeSearch } from "@/features/employees/composables/useEmployeeSearch";
import { PlusIcon, TrashIcon } from "@heroicons/vue/24/outline";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
});

const emit = defineEmits(["update:open", "save"]);

const { options: companyOptions, loading: companyLoading, setSearch: setCompanySearch } = useCompanySearch();
const { options: unitOptions, loading: unitLoading, setSearch: setUnitSearch } = useUnitSearch();

function toInt(v) {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isInteger(n) ? n : null;
}

const shared = ref({ companyId: "", unitId: "", isActive: true });
const companySelected = ref(null);
const unitSelected = ref(null);

// Daftar karyawan menyempit mengikuti perusahaan/unit terpilih (dipakai semua baris).
const { options: employeeOptions, loading: employeeLoading, setSearch: setEmployeeSearch } = useEmployeeSearch(
  () => {
    const unitId = toInt(shared.value.unitId);
    const companyId = toInt(shared.value.companyId);
    return {
      ...(unitId ? { unitIds: [unitId] } : {}),
      ...(companyId ? { companyIds: [companyId] } : {}),
    };
  },
);

const newRow = (order) => ({ employeeId: "", order: String(order) });
const rows = ref([newRow(1), newRow(2)]);
const errors = ref({});

watch(
  () => props.open,
  (open) => {
    if (open) {
      shared.value = { companyId: "", unitId: "", isActive: true };
      companySelected.value = null;
      unitSelected.value = null;
      rows.value = [newRow(1), newRow(2)];
      errors.value = {};
    }
  },
);

// Ganti perusahaan/unit → kosongkan approver tiap baris (scope berubah).
watch(
  () => [shared.value.companyId, shared.value.unitId],
  (next, prev) => {
    if (!prev || (next[0] === prev[0] && next[1] === prev[1])) return;
    rows.value.forEach((r) => (r.employeeId = ""));
  },
);

function addRow() {
  rows.value.push(newRow(rows.value.length + 1));
}
function removeRow(i) {
  rows.value.splice(i, 1);
}

const filledRows = computed(() => rows.value.filter((r) => toInt(r.employeeId) !== null));

function onSubmit() {
  const next = {};
  const companyId = toInt(shared.value.companyId);
  if (!companyId) next.company = "Perusahaan wajib dipilih.";
  if (!filledRows.value.length) next.rows = "Tambahkan minimal satu approver.";
  errors.value = next;
  if (Object.keys(next).length) return;

  const unitId = toInt(shared.value.unitId);
  const items = filledRows.value.map((r) => ({
    companyId,
    unitId,
    employeeId: toInt(r.employeeId),
    order: toInt(r.order),
    isActive: !!shared.value.isActive,
  }));
  emit("save", { items });
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <BaseModal
    :open="open"
    title="Tambah Approver Penggajian Massal"
    size="lg"
    :loading="saving"
    submit-text="Tambah Semua"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="mb-4 rounded-lg bg-mahir-primary/5 px-3 py-2.5 text-[12.5px] text-slate-600">
      Susun rantai persetujuan untuk <b>satu perusahaan/unit</b> sekaligus. Tiap baris = satu approver pada urutan tertentu.
    </div>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div>
        <label :class="labelCls">Perusahaan *</label>
        <SearchableSelect
          v-model="shared.companyId"
          :selected="companySelected"
          :options="companyOptions"
          :loading="companyLoading"
          placeholder="Pilih perusahaan"
          search-placeholder="Cari perusahaan…"
          @search="setCompanySearch"
        />
        <p v-if="errors.company" class="mt-1 text-xs text-rose-500">{{ errors.company }}</p>
      </div>
      <div>
        <label :class="labelCls">Unit <span class="font-normal text-slate-400">(opsional)</span></label>
        <SearchableSelect
          v-model="shared.unitId"
          :selected="unitSelected"
          :options="unitOptions"
          :loading="unitLoading"
          placeholder="Semua unit"
          search-placeholder="Cari unit…"
          @search="setUnitSearch"
        />
      </div>
    </div>

    <!-- Baris approver -->
    <div class="mt-4">
      <div class="mb-2 flex items-center justify-between">
        <label class="text-sm font-medium text-slate-700">Daftar Approver (urut)</label>
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-lg border border-mahir-border px-2.5 py-1 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
          @click="addRow"
        >
          <PlusIcon class="h-4 w-4" /> Tambah Baris
        </button>
      </div>
      <p v-if="errors.rows" class="mb-2 text-xs text-rose-500">{{ errors.rows }}</p>

      <div class="space-y-2">
        <div v-for="(row, i) in rows" :key="i" class="flex items-start gap-2">
          <div class="flex-1">
            <SearchableSelect
              :key="`${shared.companyId}-${shared.unitId}`"
              v-model="row.employeeId"
              :options="employeeOptions"
              :loading="employeeLoading"
              placeholder="Pilih karyawan (approver)"
              search-placeholder="Cari karyawan…"
              @search="setEmployeeSearch"
            />
          </div>
          <input
            v-model="row.order"
            type="number"
            min="1"
            :class="[fieldCls, 'w-20 flex-shrink-0']"
            title="Urutan"
            placeholder="Urut"
          />
          <button
            type="button"
            class="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-100 disabled:opacity-40"
            title="Hapus baris"
            :disabled="rows.length <= 1"
            @click="removeRow(i)"
          >
            <TrashIcon class="h-4 w-4" />
          </button>
        </div>
      </div>

      <p class="mt-2 text-[12px] text-mahir-muted">
        Daftar karyawan menyesuaikan perusahaan/unit di atas. Urutan 1 = approver pertama.
      </p>
    </div>

    <label class="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-mahir-border p-3">
      <input v-model="shared.isActive" type="checkbox" class="mt-0.5 h-4 w-4 accent-mahir-primary" />
      <span>
        <span class="block text-sm font-medium text-slate-700">Aktifkan semua</span>
        <span class="block text-[12px] text-mahir-muted">Semua approver yang ditambahkan langsung berlaku pada alur persetujuan.</span>
      </span>
    </label>
  </BaseModal>
</template>
