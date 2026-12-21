import gql from "graphql-tag";

// Daftar persetujuan lembur (overtime approval) paginated sesuai kontrak backend.
// Tiap baris = satu tugas persetujuan: satu `approver` untuk satu `overtime`.
// `params` (OvertimeApprovalParams): page, pageSize, search, status
// (OvertimeApprovalStatusChoices), plus approverId/overtimeId/overtimeIds/notId.
export const LIST_OVERTIME_APPROVAL = gql`
  query ListOvertimeApproval($params: OvertimeApprovalParams) {
    listOvertimeApproval(params: $params) {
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
          approver {
            id
            fullName
            level {
              name
            }
          }
          overtime {
            id
            date
            startTime
            endTime
            reason
            status
            ruleType
            paidHours
            amount
            attachment
            employee {
              fullName
            }
            # Seluruh rantai persetujuan lembur ini (timeline di kartu).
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

// Setujui lembur (oleh approver). `id` = id baris OvertimeApproval.
export const APPROVE_OVERTIME = gql`
  mutation ApproveOvertime($approveOvertimeId: Int!, $remark: String) {
    approveOvertime(id: $approveOvertimeId, remark: $remark) {
      data {
        id
      }
    }
  }
`;

// Tolak lembur (oleh approver). `id` = id baris OvertimeApproval.
export const REJECT_OVERTIME = gql`
  mutation RejectOvertime($rejectOvertimeId: Int!, $remark: String) {
    rejectOvertime(id: $rejectOvertimeId, remark: $remark) {
      data {
        id
      }
    }
  }
`;

// Setujui banyak lembur sekaligus. `ids` = daftar id baris OvertimeApproval.
// Hasil: count (berhasil), queued (diproses async), results, failed [{id, error}].
export const APPROVE_OVERTIME_MANY = gql`
  mutation ApproveOvertimeMany($ids: [Int!]!, $remark: String) {
    approveOvertimeMany(ids: $ids, remark: $remark) {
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

// Tolak banyak lembur sekaligus. `ids` = daftar id baris OvertimeApproval.
export const REJECT_OVERTIME_MANY = gql`
  mutation RejectOvertimeMany($ids: [Int!]!, $remark: String) {
    rejectOvertimeMany(ids: $ids, remark: $remark) {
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
