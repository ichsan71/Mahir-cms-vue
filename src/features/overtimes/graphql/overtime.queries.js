import gql from "graphql-tag";

// Daftar pengajuan lembur (overtime) paginated. `params` (OvertimeParams): page,
// pageSize, search, status, employeeId, date, ruleType.
// `employeeId` diisi dari akun login (self-service).
export const LIST_OVERTIME = gql`
  query ListOvertime($params: OvertimeParams) {
    listOvertime(params: $params) {
      data {
        count
        totalPages
        currentPage
        hasNext
        hasPrev
        results {
          id
          date
          startTime
          endTime
          reason
          status
          ruleType
          paidHours
          rate
          amount
          attachment
          employee {
            id
            fullName
          }
          approvals {
            id
            status
            approver {
              id
              fullName
            }
          }
        }
      }
    }
  }
`;

// Ajukan lembur baru. `input` (OvertimeInput): employeeId(Int!), date(String!),
// startTime(String!), endTime(String!), reason(String!), attachment(Upload).
// Status awal PENDING ditentukan backend; pengiriman persetujuan lewat submit.
export const CREATE_OVERTIME = gql`
  mutation CreateOvertime($input: OvertimeInput!) {
    createOvertime(input: $input) {
      data {
        id
        date
        startTime
        endTime
        status
      }
    }
  }
`;

// Kirim pengajuan lembur (DRAFT → masuk alur persetujuan). Dilakukan oleh pengaju.
export const SUBMIT_OVERTIME = gql`
  mutation SubmitOvertime($submitOvertimeId: Int!) {
    submitOvertime(id: $submitOvertimeId) {
      data {
        id
        status
      }
    }
  }
`;

// Batalkan pengajuan lembur. Berlaku selama belum disetujui.
export const CANCEL_OVERTIME = gql`
  mutation CancelOvertime($cancelOvertimeId: Int!) {
    cancelOvertime(id: $cancelOvertimeId) {
      data {
        id
        status
      }
    }
  }
`;
