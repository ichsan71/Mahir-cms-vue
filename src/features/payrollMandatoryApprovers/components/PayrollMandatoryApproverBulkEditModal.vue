<script setup>
// Ubah massal approver wajib — pilih beberapa approver yang ada, lalu centang
// field yang ingin diubah. Hanya field tercentang yang dikirim; nilainya sama
// untuk semua approver terpilih (updatePayrollMandatoryApproverBulk).
import { ref, watch } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { usePayrollMandatoryApproverSearch } from "../composables/usePayrollMandatoryApproverSearch";
import { useCompanySearch } from "@/features/companies/composables/useCompanySearch";
import { useUnitSearch } from "@/features/units/composables/useUnitSearch";

const props = defineProps({
  open: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
});

const emit = defineEmits(["update:open", "save"]);

const { options: approverOptions, loading: approverLoading, setSearch: setApproverSearch } =
  usePayrollMandatoryApproverSearch();
const { options: companyOptions, loading: companyLoading, setSearch: setCompanySearch } = useCompanySearch();
const { options: unitOptions, loading: unitLoading, setSearch: setUnitSearch } = useUnitSearch();

const approverIds = ref([]); // id PayrollMandatoryApprover terpilih

// Field yang bisa diubah massal. `on` = dicentang (ikut dikirim).
const blankFields = () => ({
  isActive: { on: false, val: "true" },
  companyId: { on: false, val: "" },
  unitId: { on: false, val: "" },
});
const fields = ref(blankFields());
const errors = ref({});

watch(
  () => props.open,
  (open) => {
    if (open) {
      approverIds.value = [];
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

function onSubmit() {
  const next = {};
  const ids = (approverIds.value || []).map(toInt).filter((v) => v !== null);
  if (!ids.length) next.approverIds = "Pilih minimal satu approver.";

  const f = fields.value;
  const anyField = f.isActive.on || f.companyId.on || f.unitId.on;
  if (!anyField) next.fields = "Centang minimal satu field untuk diubah.";

  errors.value = next;
  if (Object.keys(next).length) return;

  const changed = {};
  if (f.isActive.on) changed.isActive = f.isActive.val === "true";
  if (f.companyId.on) changed.companyId = toInt(f.companyId.val);
  if (f.unitId.on) changed.unitId = toInt(f.unitId.val);

  const items = ids.map((id) => ({ id, ...changed }));
  emit("save", { items });
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary disabled:bg-slate-50 disabled:text-slate-400";
const labelCls = "flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700";
</script>

<template>
  <BaseModal
    :open="open"
    title="Ubah Approver Penggajian Massal"
    size="md"
    :loading="saving"
    submit-text="Terapkan Perubahan"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="mb-4 rounded-lg bg-mahir-primary/5 px-3 py-2.5 text-[12.5px] text-slate-600">
      Pilih approver yang ingin diubah, lalu centang hanya field yang perlu diperbarui.
    </div>

    <div class="mb-4">
      <label class="mb-1 block text-sm font-medium text-slate-700">Approver yang Diubah *</label>
      <SearchableSelect
        v-model="approverIds"
        multiple
        :options="approverOptions"
        :loading="approverLoading"
        placeholder="Pilih approver"
        search-placeholder="Cari karyawan / perusahaan…"
        @search="setApproverSearch"
      />
      <p v-if="errors.approverIds" class="mt-1 text-xs text-rose-500">{{ errors.approverIds }}</p>
    </div>

    <div class="mb-1 text-[12px] font-semibold uppercase tracking-wide text-slate-400">Field yang Diubah</div>
    <p v-if="errors.fields" class="mb-2 text-xs text-rose-500">{{ errors.fields }}</p>

    <div class="space-y-3">
      <div>
        <label :class="labelCls">
          <input v-model="fields.isActive.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Status Aktif
        </label>
        <select v-model="fields.isActive.val" :disabled="!fields.isActive.on" :class="[fieldCls, 'mt-1']">
          <option value="true">Aktif</option>
          <option value="false">Nonaktif</option>
        </select>
      </div>

      <div>
        <label :class="labelCls">
          <input v-model="fields.companyId.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Perusahaan
        </label>
        <div class="mt-1" :class="{ 'pointer-events-none opacity-50': !fields.companyId.on }">
          <SearchableSelect
            v-model="fields.companyId.val"
            :options="companyOptions"
            :loading="companyLoading"
            placeholder="Pilih perusahaan"
            search-placeholder="Cari perusahaan…"
            @search="setCompanySearch"
          />
        </div>
      </div>

      <div>
        <label :class="labelCls">
          <input v-model="fields.unitId.on" type="checkbox" class="h-4 w-4 accent-mahir-primary" />
          Unit
        </label>
        <div class="mt-1" :class="{ 'pointer-events-none opacity-50': !fields.unitId.on }">
          <SearchableSelect
            v-model="fields.unitId.val"
            :options="unitOptions"
            :loading="unitLoading"
            placeholder="Pilih unit"
            search-placeholder="Cari unit…"
            @search="setUnitSearch"
          />
        </div>
      </div>
    </div>
  </BaseModal>
</template>
