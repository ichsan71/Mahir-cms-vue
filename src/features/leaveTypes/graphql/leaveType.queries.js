import gql from "graphql-tag";

// Daftar tipe cuti (leave type) paginated sesuai kontrak backend.
// `params` (LeaveTypeParams) opsional: page, pageSize, search.
// Tiap tipe punya banyak `rules` (aturan cuti per perusahaan).
export const LIST_LEAVE_TYPE = gql`
  query ListLeaveType($params: LeaveTypeParams) {
    listLeaveType(params: $params) {
      data {
        count
        totalPages
        currentPage
        hasNext
        hasPrev
        results {
          id
          name
          needClockIn
          needFieldVisit
          attendanceStatus
          usage
          rules {
            id
            daysPerYear
            minServiceMonth
            allowHalfDay
            allowCarryForward
            maxCarryForward
            carryForwardExpireAfterMonths
            maxConsecutiveDays
            allowNegativeBalance
            minimumNoticeDays
          }
        }
      }
    }
  }
`;

// Detail satu tipe cuti untuk halaman profil & prefill edit.
export const GET_LEAVE_TYPE = gql`
  query GetLeaveType($getLeaveTypeId: Int!) {
    getLeaveType(id: $getLeaveTypeId) {
      data {
        id
        name
        code
        description
        paidSalaryComponentIds
        needReason
        needAttachment
        needApproval
        needClockIn
        needFieldVisit
        isActive
        useParentApproval
        attendanceStatus
        usage
      }
    }
  }
`;

// Tambah tipe cuti. `input` (LeaveTypeInput): name, description,
// paidSalaryComponentIds (list id komponen gaji yang tetap dibayar saat cuti),
// needReason, needAttachment, needApproval, needClockIn, needFieldVisit,
// isActive, useParentApproval, attendanceStatus (ON_LEAVE/SICK/PERMISSION),
// usage (DAY/HOUR/BOTH).
export const CREATE_LEAVE_TYPE = gql`
  mutation CreateLeaveType($input: LeaveTypeInput!) {
    createLeaveType(input: $input) {
      data {
        id
        name
      }
    }
  }
`;

// Ubah tipe cuti yang ada. `editLeaveTypeId` adalah id tipe cuti.
export const EDIT_LEAVE_TYPE = gql`
  mutation EditLeaveType($input: LeaveTypeInput!, $editLeaveTypeId: Int!) {
    editLeaveType(input: $input, id: $editLeaveTypeId) {
      data {
        id
        name
      }
    }
  }
`;

// Hapus tipe cuti. `hard` selalu false (soft delete) sesuai kebijakan —
// mengikuti pola mutasi delete fitur lain.
export const DELETE_LEAVE_TYPE = gql`
  mutation DeleteLeaveType($deleteLeaveTypeId: Int!, $hard: Boolean!) {
    deleteLeaveType(id: $deleteLeaveTypeId, hard: $hard) {
      data
    }
  }
`;
