<script setup>
// Section "BPJS" pada halaman Ubah Massal. Data BPJS 1:1 per karyawan → KARTU
// PER-KARYAWAN (satu kartu tiap karyawan terpilih, tidak bisa tambah). Kartu
// di-PREFILL dari BPJS existing sehingga data lama langsung tampil & bisa diedit.
// Simpan: karyawan sudah punya BPJS → updateEmployeeBpjsBulk (id record); belum →
// createEmployeeBpjsBulk. Hanya kartu yang BERUBAH / baru-terisi yang disimpan.
// `picked` dari induk.
import { ref, computed, watch } from "vue";
import { useQuery } from "@vue/apollo-composable";
import { ShieldCheckIcon, ArrowPathIcon } from "@heroicons/vue/24/outline";
import { useBulkBpjsWrite } from "../../composables/useBulkBpjsWrite";
import { LIST_EMPLOYEE_BPJS_SUMMARY } from "../../graphql/bpjs.queries";

const props = defineProps({
  picked: { type: Array, default: () => [] },
});
const emit = defineEmits(["applied"]);

const { applyBulk, submitting } = useBulkBpjsWrite();

const KESEHATAN_CLASSES = [1, 2, 3];

// ── BPJS existing karyawan terpilih ─────────────────────────────────────────
const pickedIdNums = computed(() =>
  props.picked.map((p) => Number(p.id)).filter((n) => Number.isInteger(n) && n > 0),
);
const { result, loading, refetch } = useQuery(
  LIST_EMPLOYEE_BPJS_SUMMARY,
  () => ({ params: { employeeIds: pickedIdNums.value, page: 1, pageSize: 500 } }),
  () => ({ enabled: pickedIdNums.value.length > 0, fetchPolicy: "cache-and-network" }),
);
// Peta employeeId → BPJS (1:1, ambil record pertama).
const bpjsByEmp = computed(() => {
  const map = {};
  for (const b of result.value?.listEmployeeBpjs?.data?.results ?? []) {
    const eid = Number(b.employee?.id);
    if (Number.isInteger(eid) && !map[eid]) map[eid] = b;
  }
  return map;
});

// ── Form per karyawan (prefill dari existing) ───────────────────────────────
const rowsByEmp = ref({});
const seededEmp = ref(new Set());

const dateOnly = (v) => (v ? String(v).slice(0, 10) : "");
function rowFromBpjs(b) {
  return {
    kesehatanNumber: b?.kesehatanNumber ?? "",
    kesehatanClass: b?.kesehatanClass ?? "",
    kesehatanRegisteredDate: dateOnly(b?.kesehatanRegisteredDate),
    ketenagakerjaanNumber: b?.ketenagakerjaanNumber ?? "",
    ketenagakerjaanRegisteredDate: dateOnly(b?.ketenagakerjaanRegisteredDate),
    notes: b?.notes ?? "",
    existingId: b?.id ?? null,
    orig: null,
  };
}
const snap = (r) =>
  JSON.stringify({
    kesehatanNumber: r.kesehatanNumber,
    kesehatanClass: r.kesehatanClass,
    kesehatanRegisteredDate: r.kesehatanRegisteredDate,
    ketenagakerjaanNumber: r.ketenagakerjaanNumber,
    ketenagakerjaanRegisteredDate: r.ketenagakerjaanRegisteredDate,
    notes: r.notes,
  });

// Seed HANYA saat data settle (loading selesai), dipicu perubahan data / loading
// (BUKAN `picked`, agar karyawan baru tak di-seed dari data lama sebelum query tuntas).
watch(
  [bpjsByEmp, loading],
  () => {
    if (loading.value) return;
    for (const p of props.picked) {
      if (seededEmp.value.has(p.id)) continue;
      const row = rowFromBpjs(bpjsByEmp.value[p.id]);
      if (row.existingId) row.orig = snap(row);
      rowsByEmp.value[p.id] = row;
      seededEmp.value.add(p.id);
    }
  },
  { immediate: true },
);

// Reconcile saat pilihan berubah: bersihkan penanda seed karyawan yang dilepas.
watch(
  () => props.picked,
  () => {
    const pickedSet = new Set(props.picked.map((p) => p.id));
    for (const id of [...seededEmp.value]) if (!pickedSet.has(id)) seededEmp.value.delete(id);
  },
);

// ── Validitas & ringkasan ───────────────────────────────────────────────────
function rowHasData(r) {
  return !!(
    String(r.kesehatanNumber).trim() ||
    r.kesehatanClass ||
    r.kesehatanRegisteredDate ||
    String(r.ketenagakerjaanNumber).trim() ||
    r.ketenagakerjaanRegisteredDate ||
    String(r.notes).trim()
  );
}
function actionableFor(id) {
  const r = rowsByEmp.value[id];
  if (!r) return false;
  return r.existingId ? snap(r) !== r.orig : rowHasData(r);
}
const actionable = computed(() => props.picked.filter((p) => actionableFor(p.id)));
const createCount = computed(() => actionable.value.filter((p) => !rowsByEmp.value[p.id]?.existingId).length);
const updateCount = computed(() => actionable.value.filter((p) => rowsByEmp.value[p.id]?.existingId).length);

const notifyEmail = ref("");
const canApply = computed(() => !submitting.value && actionable.value.length > 0);

function fieldsOf(r) {
  const kelas = Number(r.kesehatanClass);
  return {
    kesehatanNumber: String(r.kesehatanNumber).trim() || null,
    kesehatanClass: Number.isInteger(kelas) && kelas > 0 ? kelas : null,
    kesehatanRegisteredDate: r.kesehatanRegisteredDate || null,
    ketenagakerjaanNumber: String(r.ketenagakerjaanNumber).trim() || null,
    ketenagakerjaanRegisteredDate: r.ketenagakerjaanRegisteredDate || null,
    notes: String(r.notes).trim() || null,
  };
}

async function onApply() {
  if (!canApply.value) return;
  const createItems = [];
  const updateItems = [];
  for (const p of props.picked) {
    if (!actionableFor(p.id)) continue;
    const r = rowsByEmp.value[p.id];
    if (r.existingId) updateItems.push({ id: Number(r.existingId), ...fieldsOf(r) });
    else createItems.push({ employeeId: Number(p.id), ...fieldsOf(r) });
  }

  const res = await applyBulk({ createItems, updateItems, notifyEmail: notifyEmail.value });
  if (res) {
    rowsByEmp.value = {};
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
const groupCls = "text-[11px] font-semibold uppercase tracking-wide text-mahir-primary";
</script>

<template>
  <div class="space-y-6">
    <!-- Intro info-card -->
    <div class="flex items-start gap-3 rounded-xl border border-mahir-border bg-mahir-primary-soft/40 px-4 py-3.5">
      <span class="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-mahir-primary-soft text-mahir-primary">
        <ShieldCheckIcon class="h-5 w-5" />
      </span>
      <div class="min-w-0 text-[12.5px] leading-relaxed">
        <p class="mb-1.5 font-semibold text-slate-700">Perbarui data BPJS banyak karyawan sekaligus</p>
        <ol class="space-y-1 text-slate-600">
          <li><b class="font-semibold text-mahir-primary">1.</b> Pilih karyawan di kolom atas — data BPJS mereka tampil otomatis (terisi) di bawah.</li>
          <li><b class="font-semibold text-mahir-primary">2.</b> Ubah kartu yang perlu (tiap karyawan punya satu data BPJS).</li>
          <li><b class="font-semibold text-mahir-primary">3.</b> Klik <b class="font-semibold text-slate-700">Terapkan</b> — hanya kartu yang berubah / baru terisi yang disimpan.</li>
        </ol>
      </div>
    </div>

    <!-- Daftar kartu BPJS -->
    <div>
      <div class="mb-2 flex items-center gap-2">
        <h4 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Data BPJS per karyawan</h4>
        <span v-if="picked.length" class="text-[11px] text-slate-400">({{ picked.length }})</span>
        <ArrowPathIcon v-if="loading" class="h-3.5 w-3.5 animate-spin text-slate-300" />
      </div>

      <p
        v-if="!picked.length"
        class="rounded-xl border border-dashed border-mahir-border px-4 py-8 text-center text-[13px] text-slate-400"
      >
        Pilih karyawan dulu di atas.
      </p>

      <div v-else class="max-h-[34rem] space-y-3 overflow-y-auto">
        <div
          v-for="p in picked"
          :key="p.id"
          class="rounded-xl border border-mahir-border p-3.5"
        >
          <div class="mb-2.5 flex items-center justify-between gap-2">
            <span class="text-[13.5px] font-semibold text-slate-800">{{ p.name }}</span>
            <span
              v-if="rowsByEmp[p.id]?.existingId"
              class="inline-flex items-center rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-600"
            >perbarui data</span>
            <span
              v-else
              class="inline-flex items-center rounded-full bg-mahir-primary-soft/70 px-2 py-0.5 text-[11px] font-medium text-mahir-primary"
            >data baru</span>
          </div>

          <template v-if="rowsByEmp[p.id]">
            <div class="grid gap-4 md:grid-cols-2">
              <!-- Kesehatan -->
              <div>
                <div class="mb-1.5" :class="groupCls">BPJS Kesehatan</div>
                <div class="grid grid-cols-2 gap-2">
                  <div class="col-span-2">
                    <span :class="miniLabelCls">Nomor</span>
                    <input v-model="rowsByEmp[p.id].kesehatanNumber" type="text" placeholder="Nomor Kesehatan" :class="fieldCls" />
                  </div>
                  <div>
                    <span :class="miniLabelCls">Kelas</span>
                    <select v-model="rowsByEmp[p.id].kesehatanClass" :class="fieldCls">
                      <option value="">—</option>
                      <option v-for="k in KESEHATAN_CLASSES" :key="k" :value="k">Kelas {{ k }}</option>
                    </select>
                  </div>
                  <div>
                    <span :class="miniLabelCls">Tgl Terdaftar</span>
                    <input v-model="rowsByEmp[p.id].kesehatanRegisteredDate" type="date" :class="fieldCls" />
                  </div>
                </div>
              </div>

              <!-- Ketenagakerjaan -->
              <div>
                <div class="mb-1.5" :class="groupCls">BPJS Ketenagakerjaan</div>
                <div class="grid grid-cols-2 gap-2">
                  <div class="col-span-2">
                    <span :class="miniLabelCls">Nomor</span>
                    <input v-model="rowsByEmp[p.id].ketenagakerjaanNumber" type="text" placeholder="Nomor Ketenagakerjaan" :class="fieldCls" />
                  </div>
                  <div class="col-span-2">
                    <span :class="miniLabelCls">Tgl Terdaftar</span>
                    <input v-model="rowsByEmp[p.id].ketenagakerjaanRegisteredDate" type="date" :class="fieldCls" />
                  </div>
                </div>
              </div>
            </div>

            <div class="mt-3">
              <span :class="miniLabelCls">Catatan</span>
              <input v-model="rowsByEmp[p.id].notes" type="text" placeholder="Opsional" :class="fieldCls" />
            </div>
          </template>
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
