import gql from "graphql-tag";

// Daftar izin di jam kerja (leave at work hour) paginated.
// `params` (LeaveAtWorkHourParams): page, pageSize, search, status, employeeId,
// employeeIds, leaveTypeId, leaveTypeIds. `employeeId` diisi dari akun login
// (self-service): karyawan biasa hanya melihat izinnya sendiri.
export const LIST_LEAVE_AT_WORK_HOUR = gql`
  query ListLeaveAtWorkHour($params: LeaveAtWorkHourParams) {
    listLeaveAtWorkHour(params: $params) {
      data {
        count
        totalPages
        currentPage
        hasNext
        hasPrev
        results {
          id
          date
          reason
          expectedCheckIn
          expectedCheckOut
          attachment
          status
          fieldCheckInAt
          fieldCheckOutAt
          inLog {
            id
            timestamp
            image
          }
          outLog {
            id
            timestamp
            image
          }
          attachments {
            id
            stage
            file
          }
          employee {
            id
            fullName
          }
          leaveType {
            id
            name
            needClockIn
            needFieldVisit
            needAttachment
            needReason
          }
        }
      }
    }
  }
`;

// Ambil approval untuk sekumpulan izin sekaligus (untuk progres persetujuan di
// list Pengajuan). Dipakai karena field nested `LeaveAtWorkHour.approvals` pada
// listLeaveAtWorkHour tidak ter-populate oleh backend — jadi approval diambil
// terpisah lewat listLeaveAtWorkHourApproval (yang andal) lalu digabung per izin.
export const LIST_LEAVE_AT_WORK_HOUR_APPROVALS_FOR_LEAVES = gql`
  query ListLeaveAtWorkHourApprovalsForLeaves($params: LeaveAtWorkHourApprovalParams) {
    listLeaveAtWorkHourApproval(params: $params) {
      data {
        results {
          id
          status
          order
          approver {
            id
            fullName
          }
          leaveAtWorkHour {
            id
          }
        }
      }
    }
  }
`;

// Ajukan izin baru. `input` (LeaveAtWorkHourInput): employeeId, leaveTypeId,
// date, reason, expectedCheckIn/expectedCheckOut (jam "HH:mm:ss", opsional),
// attachment (file, opsional), status (LeaveAtWorkHourStatusChoices).
export const CREATE_LEAVE_AT_WORK_HOUR = gql`
  mutation CreateLeaveAtWorkHour($input: LeaveAtWorkHourInput!) {
    createLeaveAtWorkHour(input: $input) {
      data {
        id
        date
        status
      }
    }
  }
`;

// Ubah izin yang masih DRAFT. `input` = LeaveAtWorkHourInput utuh (sama seperti
// create); `id` = id record izin. Hanya boleh saat status DRAFT (ditegakkan backend).
export const EDIT_LEAVE_AT_WORK_HOUR = gql`
  mutation EditLeaveAtWorkHour($id: Int!, $input: LeaveAtWorkHourInput!) {
    editLeaveAtWorkHour(id: $id, input: $input) {
      data {
        id
        date
        status
      }
    }
  }
`;

// Kirim izin DRAFT ke alur persetujuan → status berubah dari DRAFT ke PENDING.
// Setelah dikirim, izin tidak bisa diubah lagi. `id` = id record izin.
export const SUBMIT_LEAVE_AT_WORK_HOUR = gql`
  mutation SubmitLeaveAtWorkHour($id: Int!) {
    submitLeaveAtWorkHour(id: $id) {
      data {
        id
        status
      }
    }
  }
`;

// Daftar tugas persetujuan izin (satu baris = satu approver utk satu izin).
// `params` (LeaveAtWorkHourApprovalParams): approverId (id employee akun login),
// status, leaveAtWorkHourId, dst. Dipakai pada tab "Persetujuan".
export const LIST_LEAVE_AT_WORK_HOUR_APPROVAL = gql`
  query ListLeaveAtWorkHourApproval($params: LeaveAtWorkHourApprovalParams) {
    listLeaveAtWorkHourApproval(params: $params) {
      data {
        count
        totalPages
        currentPage
        hasNext
        hasPrev
        results {
          id
          status
          remark
          order
          approver {
            id
            fullName
          }
          leaveAtWorkHour {
            id
            date
            reason
            expectedCheckIn
            expectedCheckOut
            attachment
            status
            employee {
              id
              fullName
            }
            leaveType {
              id
              name
            }
            # Seluruh rantai persetujuan izin ini (timeline di kartu).
            approvals {
              id
              order
              status
              actedAt
              remark
              approver {
                id
                fullName
                level {
                  name
                }
              }
            }
          }
        }
      }
    }
  }
`;

// Setujui izin (oleh approver). `id` = id baris LeaveAtWorkHourApproval (dari
// listLeaveAtWorkHourApproval), BUKAN id record izin. `remark` opsional.
export const APPROVE_LEAVE_AT_WORK_HOUR = gql`
  mutation ApproveLeaveAtWorkHour($id: Int!, $remark: String) {
    approveLeaveAtWorkHour(id: $id, remark: $remark) {
      data {
        id
        status
      }
    }
  }
`;

// Tolak izin (oleh approver). `id` = id baris LeaveAtWorkHourApproval. `remark`
// alasan penolakan (opsional).
export const REJECT_LEAVE_AT_WORK_HOUR = gql`
  mutation RejectLeaveAtWorkHour($id: Int!, $remark: String) {
    rejectLeaveAtWorkHour(id: $id, remark: $remark) {
      data {
        id
        status
      }
    }
  }
`;

// Setujui banyak izin sekaligus. `ids` = daftar id baris LeaveAtWorkHourApproval.
// Hasil: count (berhasil), queued (diproses async), failed [{id, error}].
export const APPROVE_LEAVE_AT_WORK_HOUR_MANY = gql`
  mutation ApproveLeaveAtWorkHourMany($ids: [Int!]!, $remark: String) {
    approveLeaveAtWorkHourMany(ids: $ids, remark: $remark) {
      data {
        count
        queued
        failed {
          id
          error
        }
      }
    }
  }
`;

// Tolak banyak izin sekaligus. `ids` = daftar id baris LeaveAtWorkHourApproval.
export const REJECT_LEAVE_AT_WORK_HOUR_MANY = gql`
  mutation RejectLeaveAtWorkHourMany($ids: [Int!]!, $remark: String) {
    rejectLeaveAtWorkHourMany(ids: $ids, remark: $remark) {
      data {
        count
        queued
        failed {
          id
          error
        }
      }
    }
  }
`;

// Hapus izin (soft delete). Dipakai pembuat untuk membatalkan izinnya sendiri.
export const DELETE_LEAVE_AT_WORK_HOUR = gql`
  mutation DeleteLeaveAtWorkHour($id: Int!, $hard: Boolean!) {
    deleteLeaveAtWorkHour(id: $id, hard: $hard) {
      data
    }
  }
`;

// ── Tahapan pelaksanaan izin (setelah APPROVED) ──────────────────────────────
// Urutan untuk izin keluar jam kerja: CHECK_OUT → FIELD_CHECK_IN →
// FIELD_CHECK_OUT → CHECK_IN. Tahapan yang berlaku bergantung tipe cuti:
// needClockIn ⇒ CHECK_OUT & CHECK_IN; needFieldVisit ⇒ FIELD_CHECK_IN & FIELD_CHECK_OUT.
// Semua step pakai `input` (LeaveAtWorkHourStepInput): note, latitude, longitude,
// image (Upload), attachments ([Upload]). `id` = id record izin.
// Progres dibaca dari: outLog/inLog (clock) & fieldCheckInAt/fieldCheckOutAt (lapangan).
const STEP_RESULT = `
  data {
    id
    status
    fieldCheckInAt
    fieldCheckOutAt
    inLog {
      id
      timestamp
      image
    }
    outLog {
      id
      timestamp
      image
    }
    attachments {
      id
      stage
      file
    }
  }
`;

// CHECK_OUT: keluar kantor (clock-out) — tahap awal bila needClockIn.
export const CHECK_OUT_LEAVE_AT_WORK_HOUR = gql`
  mutation CheckOutLeaveAtWorkHour($id: Int!, $input: LeaveAtWorkHourStepInput) {
    checkOutLeaveAtWorkHour(id: $id, input: $input) {
      ${STEP_RESULT}
    }
  }
`;

// FIELD_CHECK_IN: tiba di lokasi lapangan (rekam GPS + lampiran).
export const FIELD_CHECK_IN_LEAVE_AT_WORK_HOUR = gql`
  mutation FieldCheckInLeaveAtWorkHour($id: Int!, $input: LeaveAtWorkHourStepInput) {
    fieldCheckInLeaveAtWorkHour(id: $id, input: $input) {
      ${STEP_RESULT}
    }
  }
`;

// FIELD_CHECK_OUT: selesai di lokasi lapangan (rekam GPS + lampiran).
export const FIELD_CHECK_OUT_LEAVE_AT_WORK_HOUR = gql`
  mutation FieldCheckOutLeaveAtWorkHour($id: Int!, $input: LeaveAtWorkHourStepInput) {
    fieldCheckOutLeaveAtWorkHour(id: $id, input: $input) {
      ${STEP_RESULT}
    }
  }
`;

// CHECK_IN: kembali masuk kantor (clock-in) — tahap akhir bila needClockIn.
export const CHECK_IN_LEAVE_AT_WORK_HOUR = gql`
  mutation CheckInLeaveAtWorkHour($id: Int!, $input: LeaveAtWorkHourStepInput) {
    checkInLeaveAtWorkHour(id: $id, input: $input) {
      ${STEP_RESULT}
    }
  }
`;
