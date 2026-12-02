<script setup>
// Section "Data Karyawan" pada halaman Ubah Massal. Dua mode:
//  1. "same"   — nilai sama ke semua karyawan terpilih.
//  2. "varied" — grid: nilai beda per karyawan (baris) × field (kolom).
// Keduanya pakai updateEmployeeBulk. Karyawan terpilih diterima lewat prop
// `picked` (array {id,name}) dari halaman induk; section ini TIDAK memilih
// karyawan sendiri.
import { ref, computed, watch } from "vue";
import { UsersIcon, ArrowPathIcon } from "@heroicons/vue/24/outline";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useEnumChoices } from "@/shared/composables/useEnumChoices";
import { useCompanySearch } from "@/features/companies/composables/useCompanySearch";
import { useUnitSearch } from "@/features/units/composables/useUnitSearch";
import { useLevelSearch } from "@/features/levels/composables/useLevelSearch";
import { useBranchSearch } from "@/features/branches/composables/useBranchSearch";
import { useEmploymentTypeSearch } from "@/features/employmentTypes/composables/useEmploymentTypeSearch";
import { useWorkPatternSearch } from "@/features/workPatterns/composables/useWorkPatternSearch";
import { useEmployeeSearch } from "../../composables/useEmployeeSearch";
import { useBulkUpdateEmployee } from "../../composables/useBulkUpdateEmployee";

const props = defineProps({
  // Karyawan terpilih (dari halaman induk): [{ id, name, ... }].
  picked: { type: Array, default: () => [] },
});
const emit = defineEmits(["applied"]);

const { updateBulk, submitting } = useBulkUpdateEmployee();

const pickedIds = computed(() => props.picked.map((p) => p.id));
const pickedEmployees = computed(() => props.picked.map((p) => ({ id: p.id, name: p.name })));

// Mode aktif: "same" | "varied"
const mode = ref("same");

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

// ════════════════ MODE "same" ════════════════
const blank = () => ({
  firstName: "", middleName: "", lastName: "", fullName: "", nik: "",
  birthPlace: "", birthDate: "", citizenship: "", religion: "", maritalStatus: "",
  roleName: "", hiredDate: "", resignDate: "", talentaId: "", description: "",
  branchId: "", employmentTypeId: "", levelId: "", workPatternId: "", parentId: "",
  companyIds: [], unitIds: [],
});
const form = ref(blank());

const changedFields = computed(() => {
  const f = form.value;
  const out = {};
  if (f.firstName.trim()) out.firstName = f.firstName.trim();
  if (f.middleName.trim()) out.middleName = f.middleName.trim();
  if (f.lastName.trim()) out.lastName = f.lastName.trim();
  if (f.fullName.trim()) out.fullName = f.fullName.trim();
  if (f.nik.trim()) out.nik = f.nik.trim();
  if (f.birthPlace.trim()) out.birthPlace = f.birthPlace.trim();
  if (f.birthDate) out.birthDate = f.birthDate;
  if (f.citizenship.trim()) out.citizenship = f.citizenship.trim();
  if (f.religion) out.religion = f.religion;
  if (f.maritalStatus) out.maritalStatus = f.maritalStatus;
  if (f.roleName.trim()) out.roleName = f.roleName.trim();
  if (f.hiredDate) out.hiredDate = f.hiredDate;
  if (f.resignDate) out.resignDate = f.resignDate;
  if (String(f.talentaId).trim()) {
    const n = Number(f.talentaId);
    if (!Number.isNaN(n)) out.talentaId = n;
  }
  if (f.description.trim()) out.description = f.description.trim();
  if (f.branchId) out.branchId = Number(f.branchId);
  if (f.employmentTypeId) out.employmentTypeId = Number(f.employmentTypeId);
  if (f.levelId) out.levelId = Number(f.levelId);
  if (f.workPatternId) out.workPatternId = Number(f.workPatternId);
  if (f.parentId) out.parentId = Number(f.parentId);
  if (f.companyIds.length) out.companyIds = f.companyIds.map(Number);
  if (f.unitIds.length) out.unitIds = f.unitIds.map(Number);
  return out;
});
const changedCount = computed(() => Object.keys(changedFields.value).length);

// ════════════════ MODE "varied" ════════════════
const COLUMN_CATALOG = [
  { key: "fullName", label: "Nama Lengkap", type: "text" },
  { key: "firstName", label: "Nama Depan", type: "text" },
  { key: "middleName", label: "Nama Tengah", type: "text" },
  { key: "lastName", label: "Nama Belakang", type: "text" },
  { key: "nik", label: "NIK", type: "text" },
  { key: "birthPlace", label: "Tempat Lahir", type: "text" },
  { key: "birthDate", label: "Tanggal Lahir", type: "date" },
  { key: "hiredDate", label: "Tanggal Masuk", type: "date" },
  { key: "resignDate", label: "Tanggal Resign", type: "date" },
  { key: "religion", label: "Agama", type: "enum", options: religionOptions },
  { key: "maritalStatus", label: "Status Pernikahan", type: "enum", options: maritalStatusOptions },
  { key: "citizenship", label: "Kewarganegaraan", type: "text" },
  { key: "roleName", label: "Role", type: "text" },
  { key: "talentaId", label: "Talenta ID", type: "number" },
  { key: "description", label: "Keterangan", type: "text" },
  { key: "branchId", label: "Cabang", type: "relation", options: branchOptions, loading: branchLoading, search: branchSearch },
  { key: "employmentTypeId", label: "Tipe Kepegawaian", type: "relation", options: empTypeOptions, loading: empTypeLoading, search: empTypeSearch },
  { key: "levelId", label: "Level", type: "relation", options: levelOptions, loading: levelLoading, search: levelSearch },
  { key: "workPatternId", label: "Pola Kerja", type: "relation", options: workPatternOptions, loading: workPatternLoading, search: workPatternSearch },
  { key: "parentId", label: "Atasan Langsung", type: "relation", options: parentOptions, loading: parentLoading, search: parentSearch },
  { key: "companyIds", label: "Perusahaan", type: "relationMulti", options: companyOptions, loading: companyLoading, search: companySearch },
  { key: "unitIds", label: "Unit", type: "relationMulti", options: unitOptions, loading: unitLoading, search: unitSearch },
];

const selectedColKeys = ref([]);
const selectedCols = computed(() =>
  COLUMN_CATALOG.filter((c) => selectedColKeys.value.includes(c.key)),
);
function toggleCol(key) {
  const i = selectedColKeys.value.indexOf(key);
  if (i === -1) selectedColKeys.value.push(key);
  else selectedColKeys.value.splice(i, 1);
}

// cells[employeeId][colKey] = nilai. Disinkron saat daftar karyawan berubah.
const cells = ref({});
watch(
  pickedIds,
  (ids) => {
    for (const id of ids) if (!cells.value[id]) cells.value[id] = {};
  },
  { deep: true, immediate: true },
);

function normCellVal(col, raw) {
  if (col.type === "relationMulti") {
    if (!Array.isArray(raw) || !raw.length) return null;
    return raw.map(Number);
  }
  if (col.type === "relation") {
    if (raw == null || raw === "") return null;
    const n = Number(raw);
    return Number.isNaN(n) ? null : n;
  }
  if (col.type === "number") {
    const s = String(raw ?? "").trim();
    if (s === "") return null;
    const n = Number(s);
    return Number.isNaN(n) ? null : n;
  }
  const s = String(raw ?? "").trim();
  return s === "" ? null : s;
}

const variedItems = computed(() => {
  const out = [];
  for (const p of props.picked) {
    const row = cells.value[p.id] || {};
    const obj = {};
    for (const col of selectedCols.value) {
      const v = normCellVal(col, row[col.key]);
      if (v !== null) obj[col.key] = v;
    }
    if (Object.keys(obj).length) out.push({ id: Number(p.id), ...obj });
  }
  return out;
});
const variedFilledCount = computed(() =>
  variedItems.value.reduce((acc, it) => acc + (Object.keys(it).length - 1), 0),
);

// ── Submit per mode ─────────────────────────────────────────────────────────
const notifyEmail = ref("");

const canSubmit = computed(() => {
  if (submitting.value || pickedIds.value.length === 0) return false;
  return mode.value === "same" ? changedCount.value > 0 : variedItems.value.length > 0;
});

async function onApply() {
  if (!canSubmit.value) return;
  const items =
    mode.value === "same"
      ? pickedIds.value.map((id) => ({ id: Number(id), ...changedFields.value }))
      : variedItems.value;
  const result = await updateBulk({ items, notifyEmail: notifyEmail.value });
  if (result) {
    // Reset isian setelah berhasil (daftar karyawan dibiarkan agar bisa lanjut).
    if (mode.value === "same") form.value = blank();
    else cells.value = {};
    emit("applied", result);
  }
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-3 py-2 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const cellCls =
  "w-40 rounded-md border border-mahir-border px-2 py-1.5 text-sm focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
const subHeadCls = "text-[11px] font-semibold uppercase tracking-wider text-slate-400";
</script>

<template>
  <div class="space-y-6">
    <!-- Pemilih mode -->
    <div class="inline-flex rounded-lg border border-mahir-border bg-slate-50 p-1 text-sm">
      <button
        type="button"
        class="rounded-md px-3 py-1.5 font-medium transition"
        :class="mode === 'same' ? 'bg-mahir-primary text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
        @click="mode = 'same'"
      >
        Nilai sama untuk semua
      </button>
      <button
        type="button"
        class="rounded-md px-3 py-1.5 font-medium transition"
        :class="mode === 'varied' ? 'bg-mahir-primary text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'"
        @click="mode = 'varied'"
      >
        Nilai beda per karyawan
      </button>
    </div>

    <!-- ═══════════════ MODE "same" ═══════════════ -->
    <div v-if="mode === 'same'">
      <p class="flex items-start gap-1.5 text-[12px] text-slate-500">
        <UsersIcon class="mt-0.5 h-4 w-4 flex-none text-slate-400" />
        Isi <b class="mx-1 font-semibold text-slate-600">hanya</b> field yang ingin diubah — nilai yang
        sama diterapkan ke semua karyawan terpilih. Field yang dikosongkan tidak diubah.
        <span class="ml-auto whitespace-nowrap text-slate-400">{{ changedCount }} field</span>
      </p>

      <h4 :class="['mt-4', subHeadCls]">Data Pribadi</h4>
      <div class="mt-2 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label :class="labelCls">Nama Depan</label>
          <input v-model="form.firstName" type="text" placeholder="— tidak diubah —" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Nama Tengah</label>
          <input v-model="form.middleName" type="text" placeholder="— tidak diubah —" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Nama Belakang</label>
          <input v-model="form.lastName" type="text" placeholder="— tidak diubah —" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Nama Lengkap</label>
          <input v-model="form.fullName" type="text" placeholder="— tidak diubah —" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">NIK</label>
          <input v-model="form.nik" type="text" placeholder="— tidak diubah —" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Tempat Lahir</label>
          <input v-model="form.birthPlace" type="text" placeholder="— tidak diubah —" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Tanggal Lahir</label>
          <input v-model="form.birthDate" type="date" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Kewarganegaraan</label>
          <input v-model="form.citizenship" type="text" placeholder="— tidak diubah — (mis. WNI)" :class="fieldCls" />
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
      </div>

      <h4 :class="['mt-5', subHeadCls]">Kepegawaian</h4>
      <div class="mt-2 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label :class="labelCls">Role</label>
          <input v-model="form.roleName" type="text" placeholder="— tidak diubah —" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Talenta ID</label>
          <input v-model="form.talentaId" type="number" placeholder="— tidak diubah —" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Tanggal Masuk</label>
          <input v-model="form.hiredDate" type="date" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Tanggal Resign</label>
          <input v-model="form.resignDate" type="date" :class="fieldCls" />
        </div>
        <div>
          <label :class="labelCls">Cabang</label>
          <SearchableSelect v-model="form.branchId" :options="branchOptions" :loading="branchLoading" placeholder="— tidak diubah —" search-placeholder="Cari cabang…" @search="branchSearch" />
        </div>
        <div>
          <label :class="labelCls">Tipe Kepegawaian</label>
          <SearchableSelect v-model="form.employmentTypeId" :options="empTypeOptions" :loading="empTypeLoading" placeholder="— tidak diubah —" search-placeholder="Cari tipe…" @search="empTypeSearch" />
        </div>
        <div>
          <label :class="labelCls">Level</label>
          <SearchableSelect v-model="form.levelId" :options="levelOptions" :loading="levelLoading" placeholder="— tidak diubah —" search-placeholder="Cari level…" @search="levelSearch" />
        </div>
        <div>
          <label :class="labelCls">Pola Kerja</label>
          <SearchableSelect v-model="form.workPatternId" :options="workPatternOptions" :loading="workPatternLoading" placeholder="— tidak diubah —" search-placeholder="Cari pola kerja…" @search="workPatternSearch" />
        </div>
        <div>
          <label :class="labelCls">Atasan Langsung</label>
          <SearchableSelect v-model="form.parentId" :options="parentOptions" :loading="parentLoading" placeholder="— tidak diubah —" search-placeholder="Cari karyawan…" @search="parentSearch" />
        </div>
        <div>
          <label :class="labelCls">Perusahaan</label>
          <SearchableSelect v-model="form.companyIds" multiple :options="companyOptions" :loading="companyLoading" placeholder="— tidak diubah —" search-placeholder="Cari perusahaan…" @search="companySearch" />
        </div>
        <div>
          <label :class="labelCls">Unit</label>
          <SearchableSelect v-model="form.unitIds" multiple :options="unitOptions" :loading="unitLoading" placeholder="— tidak diubah —" search-placeholder="Cari unit…" @search="unitSearch" />
        </div>
        <div class="md:col-span-2">
          <label :class="labelCls">Deskripsi / Catatan</label>
          <textarea v-model="form.description" rows="2" placeholder="— tidak diubah —" :class="fieldCls"></textarea>
        </div>
      </div>
    </div>

    <!-- ═══════════════ MODE "varied" ═══════════════ -->
    <div v-else>
      <p class="flex items-start gap-1.5 text-[12px] text-slate-500">
        <UsersIcon class="mt-0.5 h-4 w-4 flex-none text-slate-400" />
        Pilih field yang mau diedit, lalu isi nilainya per karyawan di tabel. Sel yang
        <b class="mx-1 font-semibold text-slate-600">dikosongkan</b> tidak diubah.
      </p>
      <div class="mt-3 flex flex-wrap gap-2">
        <button
          v-for="col in COLUMN_CATALOG"
          :key="col.key"
          type="button"
          class="rounded-full border px-3 py-1 text-[12.5px] font-medium transition"
          :class="selectedColKeys.includes(col.key)
            ? 'border-mahir-primary bg-mahir-primary text-white'
            : 'border-mahir-border bg-white text-slate-600 hover:border-mahir-primary hover:text-mahir-primary'"
          @click="toggleCol(col.key)"
        >
          {{ col.label }}
        </button>
      </div>

      <div v-if="picked.length && selectedCols.length" class="mt-4">
        <div class="flex items-center justify-between">
          <h4 :class="subHeadCls">Isi nilai per karyawan</h4>
          <span class="text-[11.5px] text-slate-400">
            {{ variedFilledCount }} nilai · {{ variedItems.length }} karyawan terdampak
          </span>
        </div>
        <div class="mt-3 overflow-x-auto rounded-lg border border-mahir-border">
          <table class="min-w-full border-collapse text-sm">
            <thead>
              <tr class="bg-slate-50 text-left text-xs font-semibold text-slate-500">
                <th class="sticky left-0 z-10 bg-slate-50 px-3 py-2">Karyawan</th>
                <th v-for="col in selectedCols" :key="col.key" class="whitespace-nowrap px-3 py-2">{{ col.label }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="emp in pickedEmployees" :key="emp.id" class="border-t border-mahir-border align-top">
                <td class="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-2 font-medium text-slate-700">{{ emp.name }}</td>
                <td v-for="col in selectedCols" :key="col.key" class="px-3 py-1.5">
                  <select v-if="col.type === 'enum'" v-model="cells[emp.id][col.key]" :class="cellCls">
                    <option value="">—</option>
                    <option v-for="o in col.options.value" :key="o.value" :value="o.value">{{ o.label }}</option>
                  </select>
                  <div v-else-if="col.type === 'relation'" class="w-52">
                    <SearchableSelect v-model="cells[emp.id][col.key]" :options="col.options.value" :loading="col.loading.value" placeholder="—" search-placeholder="Cari…" @search="col.search" />
                  </div>
                  <div v-else-if="col.type === 'relationMulti'" class="w-60">
                    <SearchableSelect v-model="cells[emp.id][col.key]" multiple :options="col.options.value" :loading="col.loading.value" placeholder="—" search-placeholder="Cari…" @search="col.search" />
                  </div>
                  <input
                    v-else
                    v-model="cells[emp.id][col.key]"
                    :type="col.type === 'date' ? 'date' : col.type === 'number' ? 'number' : 'text'"
                    placeholder="—"
                    :class="cellCls"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p v-else-if="picked.length && !selectedCols.length" class="mt-4 text-[12.5px] text-slate-500">
        Pilih minimal satu kolom di atas untuk mulai mengisi.
      </p>
    </div>

    <!-- Notifikasi + aksi -->
    <div class="border-t border-mahir-border pt-4">
      <label :class="labelCls">
        Kirim notifikasi ke email <span class="text-slate-400">(opsional)</span>
      </label>
      <input v-model="notifyEmail" type="email" placeholder="nama@perusahaan.com" :class="fieldCls" />
      <p class="mt-1 text-[11.5px] text-slate-400">
        Bila diisi, ringkasan hasil dikirim ke email ini saat proses selesai.
      </p>
    </div>

    <div class="flex items-center justify-between gap-3">
      <p v-if="!picked.length" class="text-[12.5px] text-slate-500">Pilih karyawan dulu di atas.</p>
      <p v-else-if="mode === 'same' && !changedCount" class="text-[12.5px] text-slate-500">Isi minimal satu field.</p>
      <p v-else-if="mode === 'varied' && !variedItems.length" class="text-[12.5px] text-slate-500">Isi minimal satu sel.</p>
      <span v-else></span>
      <button
        type="button"
        :disabled="!canSubmit"
        class="inline-flex flex-none items-center gap-1.5 rounded-lg bg-mahir-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-mahir-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        @click="onApply"
      >
        <ArrowPathIcon v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ submitting ? "Menyimpan…" : (picked.length ? `Terapkan ke ${mode === 'same' ? picked.length : variedItems.length} karyawan` : "Terapkan") }}
      </button>
    </div>
  </div>
</template>
