<script setup>
// Modal "Ubah Massal Karyawan": mengubah data BANYAK karyawan sekaligus via
// updateEmployeeBulk. Alur: pilih beberapa karyawan → isi HANYA field yang ingin
// diubah → "Terapkan" mengirim nilai yang sama ke semua karyawan terpilih.
// Field yang dikosongkan tidak dikirim (tidak diubah). Hanya field "bersama"
// yang masuk akal untuk massal; data personal (nama/NIK/tgl lahir) tidak di sini.
import { ref, computed, watch } from "vue";
import { UsersIcon } from "@heroicons/vue/24/outline";
import BaseModal from "@/shared/components/BaseModal.vue";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useEnumChoices } from "@/shared/composables/useEnumChoices";
import { useCompanySearch } from "@/features/companies/composables/useCompanySearch";
import { useUnitSearch } from "@/features/units/composables/useUnitSearch";
import { useLevelSearch } from "@/features/levels/composables/useLevelSearch";
import { useBranchSearch } from "@/features/branches/composables/useBranchSearch";
import { useEmploymentTypeSearch } from "@/features/employmentTypes/composables/useEmploymentTypeSearch";
import { useWorkPatternSearch } from "@/features/workPatterns/composables/useWorkPatternSearch";
import { useEmployeeSearch } from "../composables/useEmployeeSearch";
import { useBulkUpdateEmployee } from "../composables/useBulkUpdateEmployee";

const props = defineProps({
  open: { type: Boolean, default: false },
});
const emit = defineEmits(["update:open", "updated"]);

const { updateBulk, submitting } = useBulkUpdateEmployee();

// ── Pemilih karyawan (target) ───────────────────────────────────────────────
const { options: empOptions, loading: empLoading, setSearch: empSearch } = useEmployeeSearch();
const knownNames = ref({});
watch(empOptions, (opts) => {
  for (const o of opts) knownNames.value[o.id] = o.name;
});
const pickedIds = ref([]);
const pickedEmployees = computed(() =>
  pickedIds.value.map((id) => ({ id, name: knownNames.value[id] ?? `#${id}` })),
);

// ── Sumber opsi field (reuse composable yang sama dengan form register) ──────
const { options: companyOptions, loading: companyLoading, setSearch: companySearch } = useCompanySearch();
const { options: unitOptions, loading: unitLoading, setSearch: unitSearch } = useUnitSearch();
const { options: levelOptions, loading: levelLoading, setSearch: levelSearch } = useLevelSearch();
const { options: branchOptions, loading: branchLoading, setSearch: branchSearch } = useBranchSearch();
const { options: empTypeOptions, loading: empTypeLoading, setSearch: empTypeSearch } = useEmploymentTypeSearch();
const { options: workPatternOptions, loading: workPatternLoading, setSearch: workPatternSearch } = useWorkPatternSearch();
const { options: parentOptions, loading: parentLoading, setSearch: parentSearch } = useEmployeeSearch();
const { options: religionOptions, loading: religionLoading } = useEnumChoices("RELIGION");
const { options: maritalStatusOptions, loading: maritalStatusLoading } = useEnumChoices("MARITAL_STATUS");

// ── Form field bersama (hanya yang terisi yang dikirim) ─────────────────────
const blank = () => ({
  branchId: "",
  employmentTypeId: "",
  levelId: "",
  workPatternId: "",
  parentId: "",
  companyIds: [],
  unitIds: [],
  religion: "",
  maritalStatus: "",
  roleName: "",
  citizenship: "",
  resignDate: "",
});
const form = ref(blank());

// Payload field yang BENAR-BENAR diubah (hanya yang terisi). Id relasi dipaksa
// Number (opsi id bisa berupa string).
const changedFields = computed(() => {
  const f = form.value;
  const out = {};
  if (f.branchId) out.branchId = Number(f.branchId);
  if (f.employmentTypeId) out.employmentTypeId = Number(f.employmentTypeId);
  if (f.levelId) out.levelId = Number(f.levelId);
  if (f.workPatternId) out.workPatternId = Number(f.workPatternId);
  if (f.parentId) out.parentId = Number(f.parentId);
  if (f.companyIds.length) out.companyIds = f.companyIds.map(Number);
  if (f.unitIds.length) out.unitIds = f.unitIds.map(Number);
  if (f.religion) out.religion = f.religion;
  if (f.maritalStatus) out.maritalStatus = f.maritalStatus;
  if (f.roleName.trim()) out.roleName = f.roleName.trim();
  if (f.citizenship.trim()) out.citizenship = f.citizenship.trim();
  if (f.resignDate) out.resignDate = f.resignDate;
  return out;
});
const changedCount = computed(() => Object.keys(changedFields.value).length);

const notifyEmail = ref("");

const canSubmit = computed(
  () => !submitting.value && pickedIds.value.length > 0 && changedCount.value > 0,
);

watch(
  () => props.open,
  (open) => {
    if (open) {
      pickedIds.value = [];
      form.value = blank();
      notifyEmail.value = "";
    }
  },
);

async function onSubmit() {
  if (!canSubmit.value) return;
  const fields = changedFields.value;
  const items = pickedIds.value.map((id) => ({ id: Number(id), ...fields }));
  const result = await updateBulk({ items, notifyEmail: notifyEmail.value });
  if (result) {
    emit("updated", result);
    emit("update:open", false);
  }
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
const sectionCls = "text-xs font-bold uppercase tracking-wider text-slate-400";
</script>

<template>
  <BaseModal
    :open="open"
    title="Ubah Massal Karyawan"
    size="xl"
    :loading="submitting"
    :submit-disabled="!canSubmit"
    :submit-text="changedCount && pickedIds.length ? `Terapkan ke ${pickedIds.length} karyawan` : 'Terapkan'"
    @update:open="emit('update:open', $event)"
    @submit="onSubmit"
  >
    <div class="space-y-6">
      <!-- Target karyawan -->
      <div>
        <h3 :class="sectionCls">Karyawan yang diubah</h3>
        <div class="mt-3">
          <label :class="labelCls">
            Pilih karyawan <span class="text-rose-500">*</span>
          </label>
          <SearchableSelect
            v-model="pickedIds"
            :selected="pickedEmployees"
            :options="empOptions"
            :loading="empLoading"
            multiple
            placeholder="Pilih karyawan…"
            search-placeholder="Cari nama karyawan…"
            @search="empSearch"
          />
          <p class="mt-1 text-xs text-slate-400">
            {{ pickedIds.length }} karyawan dipilih.
          </p>
        </div>
      </div>

      <!-- Field yang diubah -->
      <div>
        <div class="flex items-center justify-between">
          <h3 :class="sectionCls">Field yang diubah</h3>
          <span class="text-[11.5px] text-slate-400">{{ changedCount }} field akan diubah</span>
        </div>
        <p class="mt-1 flex items-start gap-1.5 text-[12px] text-slate-500">
          <UsersIcon class="mt-0.5 h-4 w-4 flex-none text-slate-400" />
          Isi <b class="mx-1 font-semibold text-slate-600">hanya</b> field yang ingin diubah — nilai yang
          sama akan diterapkan ke semua karyawan terpilih. Field yang dikosongkan tidak diubah.
        </p>

        <div class="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label :class="labelCls">Cabang</label>
            <SearchableSelect
              v-model="form.branchId"
              :options="branchOptions"
              :loading="branchLoading"
              placeholder="— tidak diubah —"
              search-placeholder="Cari cabang…"
              @search="branchSearch"
            />
          </div>
          <div>
            <label :class="labelCls">Tipe Kepegawaian</label>
            <SearchableSelect
              v-model="form.employmentTypeId"
              :options="empTypeOptions"
              :loading="empTypeLoading"
              placeholder="— tidak diubah —"
              search-placeholder="Cari tipe…"
              @search="empTypeSearch"
            />
          </div>
          <div>
            <label :class="labelCls">Level</label>
            <SearchableSelect
              v-model="form.levelId"
              :options="levelOptions"
              :loading="levelLoading"
              placeholder="— tidak diubah —"
              search-placeholder="Cari level…"
              @search="levelSearch"
            />
          </div>
          <div>
            <label :class="labelCls">Pola Kerja</label>
            <SearchableSelect
              v-model="form.workPatternId"
              :options="workPatternOptions"
              :loading="workPatternLoading"
              placeholder="— tidak diubah —"
              search-placeholder="Cari pola kerja…"
              @search="workPatternSearch"
            />
          </div>
          <div>
            <label :class="labelCls">Atasan Langsung</label>
            <SearchableSelect
              v-model="form.parentId"
              :options="parentOptions"
              :loading="parentLoading"
              placeholder="— tidak diubah —"
              search-placeholder="Cari karyawan…"
              @search="parentSearch"
            />
          </div>
          <div>
            <label :class="labelCls">Role</label>
            <input v-model="form.roleName" type="text" placeholder="— tidak diubah —" :class="fieldCls" />
          </div>
          <div>
            <label :class="labelCls">Perusahaan</label>
            <SearchableSelect
              v-model="form.companyIds"
              multiple
              :options="companyOptions"
              :loading="companyLoading"
              placeholder="— tidak diubah —"
              search-placeholder="Cari perusahaan…"
              @search="companySearch"
            />
          </div>
          <div>
            <label :class="labelCls">Unit</label>
            <SearchableSelect
              v-model="form.unitIds"
              multiple
              :options="unitOptions"
              :loading="unitLoading"
              placeholder="— tidak diubah —"
              search-placeholder="Cari unit…"
              @search="unitSearch"
            />
          </div>
          <div>
            <label :class="labelCls">Agama</label>
            <select v-model="form.religion" :disabled="religionLoading" :class="fieldCls">
              <option value="">— tidak diubah —</option>
              <option v-for="r in religionOptions" :key="r.value" :value="r.value">{{ r.label }}</option>
            </select>
          </div>
          <div>
            <label :class="labelCls">Status Pernikahan</label>
            <select v-model="form.maritalStatus" :disabled="maritalStatusLoading" :class="fieldCls">
              <option value="">— tidak diubah —</option>
              <option v-for="m in maritalStatusOptions" :key="m.value" :value="m.value">{{ m.label }}</option>
            </select>
          </div>
          <div>
            <label :class="labelCls">Kewarganegaraan</label>
            <input v-model="form.citizenship" type="text" placeholder="— tidak diubah — (mis. WNI)" :class="fieldCls" />
          </div>
          <div>
            <label :class="labelCls">Tanggal Resign</label>
            <input v-model="form.resignDate" type="date" :class="fieldCls" />
          </div>
        </div>
      </div>

      <!-- Notifikasi -->
      <div>
        <label :class="labelCls">
          Kirim notifikasi ke email <span class="text-slate-400">(opsional)</span>
        </label>
        <input
          v-model="notifyEmail"
          type="email"
          placeholder="nama@perusahaan.com"
          :class="fieldCls"
        />
        <p class="mt-1 text-[11.5px] text-slate-400">
          Bila diisi, ringkasan hasil dikirim ke email ini saat proses selesai.
        </p>
      </div>

      <p v-if="pickedIds.length && !changedCount" class="text-[12.5px] font-medium text-mahir-danger">
        Isi minimal satu field yang ingin diubah.
      </p>
    </div>
  </BaseModal>
</template>
