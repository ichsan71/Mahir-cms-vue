<script setup>
// Section "Keluarga" pada halaman Ubah Massal. ROW-BUILDER KARTU: daftar baris
// anggota keluarga bebas — tiap baris memilih karyawan (dari yang dipilih di atas)
// + isi datanya. SATU KARYAWAN BISA PUNYA BANYAK ANGGOTA (tambah baris sebanyak
// perlu). Baris di-seed dari anggota existing karyawan terpilih (tampil & bisa
// diedit); karyawan tanpa anggota dapat satu baris kosong. Simpan: baris existing
// yang BERUBAH → updateEmployeeFamilyMemberBulk (id); baris baru terisi →
// createEmployeeFamilyMemberBulk. Baris existing tak berubah dilewati.
import { ref, computed, watch } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { UsersIcon, ArrowPathIcon, PlusIcon, TrashIcon } from "@heroicons/vue/24/outline";
import SearchableSelect from "@/shared/components/SearchableSelect.vue";
import { useEnumChoices } from "@/shared/composables/useEnumChoices";
import { useBulkFamilyMemberWrite } from "../../composables/useBulkFamilyMemberWrite";
import { LIST_EMPLOYEE_FAMILY_MEMBER_SUMMARY } from "../../graphql/familyMember.queries";

const props = defineProps({
  picked: { type: Array, default: () => [] },
});
const emit = defineEmits(["applied"]);

const { applyBulk, submitting } = useBulkFamilyMemberWrite();

// Gender (String bebas di backend; nilai MALE/FEMALE) — samakan dgn EmployeeFamilyMemberCard.
const GENDERS = [
  { value: "MALE", label: "Laki-laki" },
  { value: "FEMALE", label: "Perempuan" },
];
// Hubungan keluarga dari enum backend (employeeChoices grup FAMILY_RELATIONSHIP).
// options [{ value: nama enum (dikirim ke backend), label: teks tampilan }].
const { options: relationshipOptions } = useEnumChoices("FAMILY_RELATIONSHIP");

// ── Anggota existing karyawan terpilih ──────────────────────────────────────
const pickedIdNums = computed(() =>
  props.picked.map((p) => Number(p.id)).filter((n) => Number.isInteger(n) && n > 0),
);
const { result, loading, refetch } = useQuery(
  LIST_EMPLOYEE_FAMILY_MEMBER_SUMMARY,
  () => ({ params: { employeeIds: pickedIdNums.value, page: 1, pageSize: 500 } }),
  () => ({ enabled: pickedIdNums.value.length > 0, fetchPolicy: "cache-and-network" }),
);
const membersByEmp = computed(() => {
  const map = {};
  for (const m of result.value?.listEmployeeFamilyMember?.data?.results ?? []) {
    const eid = Number(m.employee?.id);
    if (Number.isInteger(eid)) (map[eid] ||= []).push(m);
  }
  return map;
});

// Opsi & label karyawan (pool = yang dipilih di atas).
const employeeOptions = computed(() => props.picked.map((p) => ({ id: p.id, name: p.name })));
const pickedById = computed(() => {
  const map = {};
  for (const p of props.picked) map[p.id] = p;
  return map;
});

// ── Baris anggota (row-builder) ─────────────────────────────────────────────
const rows = ref([]);
const seededEmp = ref(new Set());
let seq = 0;

const dateOnly = (v) => (v ? String(v).slice(0, 10) : "");
function fieldsSnap(r) {
  return JSON.stringify({
    name: r.name,
    relationship: r.relationship,
    birthDate: r.birthDate,
    gender: r.gender,
    nik: r.nik,
    occupation: r.occupation,
    isDependent: r.isDependent,
  });
}
function makeRow({ employeeId = "", existing = null }) {
  const r = {
    key: ++seq,
    employeeId,
    existingId: existing?.id ?? null,
    existingName: existing?.name ?? null,
    name: existing?.name ?? "",
    relationship: existing?.relationship ?? "",
    birthDate: dateOnly(existing?.birthDate),
    gender: existing?.gender ?? "",
    nik: existing?.nik ?? "",
    occupation: existing?.occupation ?? "",
    isDependent: existing ? !!existing.isDependent : false,
    orig: null,
  };
  r.orig = existing ? fieldsSnap(r) : null;
  return r;
}

// Seed HANYA saat data settle (loading selesai), dipicu perubahan data / loading
// (BUKAN `picked`, agar karyawan baru tak di-seed dari data lama sebelum query tuntas).
watch(
  [membersByEmp, loading],
  () => {
    if (loading.value) return;
    for (const p of props.picked) {
      if (seededEmp.value.has(p.id)) continue;
      const list = membersByEmp.value[p.id] ?? [];
      if (list.length) {
        for (const m of list) rows.value.push(makeRow({ employeeId: p.id, existing: m }));
      } else {
        rows.value.push(makeRow({ employeeId: p.id }));
      }
      seededEmp.value.add(p.id);
    }
  },
  { immediate: true },
);

// Reconcile saat pilihan berubah: buang baris karyawan tak-lagi-dipilih.
watch(
  () => props.picked,
  () => {
    const pickedSet = new Set(props.picked.map((p) => p.id));
    rows.value = rows.value.filter((r) => r.employeeId === "" || pickedSet.has(r.employeeId));
    for (const id of [...seededEmp.value]) if (!pickedSet.has(id)) seededEmp.value.delete(id);
  },
);

function onRowEmployee(row, id) {
  row.employeeId = id;
}
function addRow() {
  rows.value.push(makeRow({}));
}
function removeRow(key) {
  rows.value = rows.value.filter((r) => r.key !== key);
}

// ── Validitas & ringkasan ───────────────────────────────────────────────────
function rowFilled(r) {
  return !!(r.employeeId && r.name.trim() && r.relationship.trim());
}
function rowChanged(r) {
  if (r.orig == null) return true; // anggota baru
  return fieldsSnap(r) !== r.orig;
}
const actionable = computed(() => rows.value.filter((r) => rowFilled(r) && rowChanged(r)));
const anyFilled = computed(() => rows.value.some((r) => rowFilled(r)));
const createCount = computed(() => actionable.value.filter((r) => !r.existingId).length);
const updateCount = computed(() => actionable.value.filter((r) => r.existingId).length);

const notifyEmail = ref("");
const canApply = computed(() => !submitting.value && actionable.value.length > 0);

async function onApply() {
  if (!canApply.value) return;
  const createItems = [];
  const updateItems = [];
  for (const r of rows.value) {
    if (!rowFilled(r) || !rowChanged(r)) continue;
    const fields = {
      name: r.name.trim(),
      relationship: r.relationship.trim(),
      birthDate: r.birthDate || null,
      gender: r.gender?.trim() || null,
      nik: r.nik?.trim() || null,
      occupation: r.occupation?.trim() || null,
      isDependent: !!r.isDependent,
    };
    if (r.existingId) updateItems.push({ id: Number(r.existingId), ...fields });
    else createItems.push({ employeeId: Number(r.employeeId), ...fields });
  }

  const res = await applyBulk({ createItems, updateItems, notifyEmail: notifyEmail.value });
  if (res) {
    rows.value = [];
    seededEmp.value = new Set();
    notifyEmail.value = "";
    await refetch();
    emit("applied", res);
  }
}

const fieldCls =
  "w-full rounded-lg border border-mahir-border px-2.5 py-1.5 text-[13px] focus:border-mahir-primary focus:outline-none focus:ring-1 focus:ring-mahir-primary";
const miniLabelCls = "mb-0.5 block text-[11px] font-medium text-slate-400";
const labelCls = "mb-1 block text-sm font-medium text-slate-700";
</script>

<template>
  <div class="space-y-6">
    <!-- Intro info-card -->
    <div class="flex items-start gap-3 rounded-xl border border-mahir-border bg-mahir-primary-soft/40 px-4 py-3.5">
      <span class="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-mahir-primary-soft text-mahir-primary">
        <UsersIcon class="h-5 w-5" />
      </span>
      <div class="min-w-0 text-[12.5px] leading-relaxed">
        <p class="mb-1.5 font-semibold text-slate-700">Kelola anggota keluarga banyak karyawan sekaligus</p>
        <ol class="space-y-1 text-slate-600">
          <li><b class="font-semibold text-mahir-primary">1.</b> Pilih karyawan di kolom atas — anggota keluarga mereka tampil otomatis sebagai baris di bawah.</li>
          <li><b class="font-semibold text-mahir-primary">2.</b> Ubah tiap baris sesuai kebutuhan. Satu karyawan bisa punya <b class="font-semibold text-slate-700">beberapa anggota</b> — klik <b class="font-semibold text-slate-700">Tambah anggota</b> lalu pilih karyawan yang sama lagi.</li>
          <li><b class="font-semibold text-mahir-primary">3.</b> Klik <b class="font-semibold text-slate-700">Terapkan</b> — hanya baris yang berubah / anggota baru yang disimpan.</li>
        </ol>
      </div>
    </div>

    <!-- Daftar baris anggota -->
    <div>
      <div class="mb-2 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h4 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Anggota keluarga</h4>
          <span v-if="rows.length" class="text-[11px] text-slate-400">({{ rows.length }})</span>
          <ArrowPathIcon v-if="loading" class="h-3.5 w-3.5 animate-spin text-slate-300" />
        </div>
        <button
          type="button"
          :disabled="!picked.length"
          class="inline-flex items-center gap-1.5 rounded-lg border border-mahir-border px-3 py-1.5 text-[13px] font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          @click="addRow"
        >
          <PlusIcon class="h-4 w-4" /> Tambah anggota
        </button>
      </div>

      <p
        v-if="!picked.length"
        class="rounded-xl border border-dashed border-mahir-border px-4 py-8 text-center text-[13px] text-slate-400"
      >
        Pilih karyawan dulu di atas.
      </p>

      <div v-else class="max-h-[34rem] space-y-2 overflow-y-auto">
        <div v-for="row in rows" :key="row.key" class="rounded-xl border border-mahir-border p-3">
          <!-- Baris atas: karyawan + status + tanggungan + hapus -->
          <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div class="w-full sm:w-60">
              <span :class="miniLabelCls">Karyawan</span>
              <SearchableSelect
                :model-value="row.employeeId"
                :selected="pickedById[row.employeeId] ? { id: row.employeeId, name: pickedById[row.employeeId].name } : null"
                :options="employeeOptions"
                placeholder="Pilih karyawan…"
                search-placeholder="Cari karyawan…"
                @update:model-value="onRowEmployee(row, $event)"
              />
            </div>

            <span v-if="row.existingId" class="inline-flex items-center self-end rounded-full bg-sky-50 px-2 py-1 text-[11px] font-medium text-sky-600">
              perbarui {{ row.existingName }}
            </span>
            <span v-else class="inline-flex items-center self-end rounded-full bg-mahir-primary-soft/70 px-2 py-1 text-[11px] font-medium text-mahir-primary">
              anggota baru
            </span>

            <label class="flex cursor-pointer items-center gap-1.5 self-end text-[12.5px] text-slate-600">
              <input v-model="row.isDependent" type="checkbox" class="h-4 w-4 rounded border-slate-300 text-mahir-primary focus:ring-mahir-primary" />
              Tanggungan
            </label>

            <button
              type="button"
              class="ml-auto self-end inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-mahir-danger"
              title="Hapus baris"
              @click="removeRow(row.key)"
            >
              <TrashIcon class="h-4 w-4" />
            </button>
          </div>

          <!-- Baris bawah: field anggota -->
          <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div>
              <span :class="miniLabelCls">Nama <span class="text-rose-400">*</span></span>
              <input v-model="row.name" type="text" placeholder="Nama anggota" :class="fieldCls" />
            </div>
            <div>
              <span :class="miniLabelCls">Hubungan <span class="text-rose-400">*</span></span>
              <select v-model="row.relationship" :class="fieldCls">
                <option value="">—</option>
                <option v-for="o in relationshipOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
              </select>
            </div>
            <div>
              <span :class="miniLabelCls">Tgl Lahir</span>
              <input v-model="row.birthDate" type="date" :class="fieldCls" />
            </div>
            <div>
              <span :class="miniLabelCls">Gender</span>
              <select v-model="row.gender" :class="fieldCls">
                <option value="">—</option>
                <option v-for="g in GENDERS" :key="g.value" :value="g.value">{{ g.label }}</option>
              </select>
            </div>
            <div>
              <span :class="miniLabelCls">NIK</span>
              <input v-model="row.nik" type="text" placeholder="NIK" :class="fieldCls" class="font-mono" />
            </div>
            <div>
              <span :class="miniLabelCls">Pekerjaan</span>
              <input v-model="row.occupation" type="text" placeholder="Opsional" :class="fieldCls" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Notifikasi -->
    <div class="border-t border-mahir-border pt-4">
      <label :class="labelCls">
        Kirim notifikasi ke email <span class="text-slate-400">(opsional)</span>
      </label>
      <div class="sm:max-w-sm">
        <input v-model="notifyEmail" type="email" placeholder="nama@perusahaan.com" :class="fieldCls" />
      </div>
    </div>

    <!-- Aksi -->
    <div class="flex items-center justify-between gap-3">
      <p v-if="!picked.length" class="text-[12.5px] text-slate-500">Pilih karyawan dulu di atas.</p>
      <p v-else-if="!anyFilled" class="text-[12.5px] text-slate-500">Lengkapi minimal satu anggota (Karyawan, Nama, Hubungan).</p>
      <p v-else-if="!actionable.length" class="text-[12.5px] text-slate-500">Belum ada perubahan untuk disimpan.</p>
      <span v-else class="text-[12.5px] text-slate-400">
        <template v-if="createCount">{{ createCount }} dibuat</template>
        <template v-if="createCount && updateCount"> · </template>
        <template v-if="updateCount">{{ updateCount }} diperbarui</template>
      </span>
      <button
        type="button"
        :disabled="!canApply"
        class="inline-flex flex-none items-center gap-1.5 rounded-lg bg-mahir-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-mahir-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        @click="onApply"
      >
        <ArrowPathIcon v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ submitting ? "Menyimpan…" : (actionable.length ? `Terapkan (${actionable.length})` : "Terapkan") }}
      </button>
    </div>
  </div>
</template>
