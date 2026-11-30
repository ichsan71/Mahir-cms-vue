<script setup>
// Pratinjau slip gaji (lembar A4) sebelum diunduh. Slip dirender dari modul
// SlipGaji (markup + CSS yang sama dengan hasil cetak), jadi yang terlihat =
// yang didapat — termasuk logo perusahaan (tampil normal sebagai <img>).
//
// Tombol "Unduh PDF" memakai jalur cetak browser (Save as PDF). Jalur ini sengaja
// dipilih, bukan html2canvas: perenderan cetak browser bisa menampilkan logo
// lintas-origin tanpa CORS, sedangkan html2canvas tidak.
import { ref, computed, watch, nextTick, onBeforeUnmount } from "vue";
import BaseModal from "@/shared/components/BaseModal.vue";
import { usePayslipPrint } from "../composables/usePayslipPrint";

const props = defineProps({
  open: { type: Boolean, default: false },
  payslip: { type: Object, default: null },
  employee: { type: Object, default: null },
});
const emit = defineEmits(["update:open"]);

const { download, renderHtml, printing } = usePayslipPrint();

const html = computed(() =>
  props.open && props.payslip ? renderHtml(props.payslip, props.employee) : "",
);

// Skala lembar 210mm (~794px) agar muat di lebar modal.
const stage = ref(null);
const scale = ref(1);
let ro = null;
function fit() {
  const el = stage.value;
  if (!el) return;
  const w = el.clientWidth - 24; // dikurangi padding stage
  scale.value = Math.min(1, w / 794);
}
watch(
  () => props.open,
  async (open) => {
    if (!open) {
      ro?.disconnect();
      ro = null;
      return;
    }
    await nextTick();
    fit();
    if (stage.value && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(fit);
      ro.observe(stage.value);
    }
  },
);
onBeforeUnmount(() => ro?.disconnect());

function onDownload() {
  if (props.payslip) download(props.payslip, props.employee);
}
</script>

<template>
  <BaseModal
    :open="open"
    title="Pratinjau Slip Gaji"
    size="2xl"
    :loading="printing"
    :submit-text="printing ? 'Menyiapkan…' : 'Unduh PDF'"
    @update:open="emit('update:open', $event)"
    @submit="onDownload"
  >
    <div ref="stage" class="overflow-auto rounded-xl bg-slate-200/70 p-3">
      <div
        class="mx-auto bg-white shadow-lg"
        style="width: max-content"
        :style="{ zoom: scale }"
        v-html="html"
      ></div>
    </div>
    <p class="mt-2 text-[11px] text-slate-400">
      Tombol <b>Unduh PDF</b> menyimpan berkas langsung (tanpa dialog). Logo
      perusahaan ikut tercetak.
    </p>
  </BaseModal>
</template>
