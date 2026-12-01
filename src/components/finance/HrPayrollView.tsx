import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n/translations';
import { Employee, EmployeeAttendance, AttendanceStatus, AdvanceSalary, PayrollEntry } from '../../types';
import { getLocalDateString } from '../../utils/dateUtils';
import { canUserDelete, canUserEdit } from '../../utils/permissions';
import { Badge } from '../common/Badge';
import {
  Users,
  Plus,
  DollarSign,
  Calendar,
  CalendarCheck,
  CreditCard,
  Building,
  CheckCircle2,
  Check,
  FileSpreadsheet,
  AlertCircle,
  X,
  XCircle,
  Save,
  Printer,
  ChevronRight,
  TrendingDown,
  UserX,
  UserCheck,
  RotateCcw,
  Trash2,
  Edit2,
  Search,
  Download,
  Phone,
  Mail,
  MapPin,
  Clock,
  ShieldCheck,
  FileText,
  Briefcase,
  HelpCircle,
} from 'lucide-react';

// Helper to calculate service duration
function calculateDuration(startDateStr: string, endDateStr?: string, language: 'en' | 'bn' = 'bn'): string {
  if (!startDateStr) return '-';
  const start = new Date(startDateStr);
  const end = endDateStr ? new Date(endDateStr) : new Date();

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();

  if (months < 0) {
    years--;
    months += 12;
  }

  if (years <= 0 && months <= 0) {
    const diffDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    return language === 'bn' ? `${diffDays} দিন` : `${diffDays} days`;
  }

  const parts: string[] = [];
  if (years > 0) {
    parts.push(language === 'bn' ? `${years} বছর` : `${years} yr${years > 1 ? 's' : ''}`);
  }
  if (months > 0) {
    parts.push(language === 'bn' ? `${months} মাস` : `${months} mo${months > 1 ? 's' : ''}`);
  }

  return parts.join(' ') || (language === 'bn' ? '১ মাসের কম' : '< 1 month');
}

export const HrPayrollView: React.FC = () => {
  const {
    language,
    employees,
    employeeAttendances,
    advanceSalaries,
    payrollHistory,
    wallets,
    companySettings,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    resignEmployee,
    rejoinEmployee,
    giveAdvanceSalary,
    payEmployeeSalary,
    processMonthlyPayroll,
    saveEmployeeAttendance,
    markBulkAttendance,
    deleteEmployeeAttendance,
    openPrintModal,
    formatCurrency,
    showToast,
    activeHrSubTab,
    setActiveHrSubTab,
    currentUser,
  } = useApp();
  const { t } = useTranslation(language);

  // Sub-tabs: 'employees' | 'attendance' | 'resigned' | 'advance' | 'payroll'
  const subTab = activeHrSubTab;
  const setSubTab = setActiveHrSubTab;

  const hasDeletePermission = canUserDelete(currentUser, 'hr');
  const hasEditPermission = canUserEdit(currentUser, 'hr');

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');

  // Employee Add / Edit Modal
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [nid, setNid] = useState('');
  const [address, setAddress] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [baseSalary, setBaseSalary] = useState('');
  const [houseRentAllowance, setHouseRentAllowance] = useState('0');
  const [medicalAllowance, setMedicalAllowance] = useState('0');
  const [conveyanceAllowance, setConveyanceAllowance] = useState('0');

  // Resignation Modal
  const [isResignModalOpen, setIsResignModalOpen] = useState(false);
  const [resigningEmp, setResigningEmp] = useState<Employee | null>(null);
  const [resignedDate, setResignedDate] = useState('');
  const [resignationReason, setResignationReason] = useState('Personal Reason');
  const [customReason, setCustomReason] = useState('');
  const [settlementNotes, setSettlementNotes] = useState('');
  const [finalSettlementPaid, setFinalSettlementPaid] = useState(false);
  const [finalSettlementAmount, setFinalSettlementAmount] = useState('0');
  const [settlementWalletId, setSettlementWalletId] = useState(wallets[0]?.id || '');

  // Advance Salary Modal
  const [isAdvanceModalOpen, setIsAdvanceModalOpen] = useState(false);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [advanceWalletId, setAdvanceWalletId] = useState(wallets[0]?.id || '');
  const [advanceReason, setAdvanceReason] = useState('');

  // Payroll & Attendance Dates
  const todayLocalStr = getLocalDateString();
  const currentMonthStr = todayLocalStr.slice(0, 7); // e.g. "2026-12"
  const [payrollMonth, setPayrollMonth] = useState(currentMonthStr);
  const [payrollWalletId, setPayrollWalletId] = useState(wallets[0]?.id || '');

  // Attendance & Absence Note State
  const [attendanceDate, setAttendanceDate] = useState(todayLocalStr);
  const [attendanceReportMonth, setAttendanceReportMonth] = useState(currentMonthStr);
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceDept, setAttendanceDept] = useState('ALL');
  const [showOnlyAbsentInReport, setShowOnlyAbsentInReport] = useState(false);
  const [absenceNoteDrafts, setAbsenceNoteDrafts] = useState<Record<string, string>>({});
  const [editingAbsenceModal, setEditingAbsenceModal] = useState<{
    employee: Employee;
    date: string;
    note: string;
  } | null>(null);

  // Single Employee Salary & Due Payment Modal
  const [isPaySalaryModalOpen, setIsPaySalaryModalOpen] = useState(false);
  const [payingEmp, setPayingEmp] = useState<Employee | null>(null);
  const [payModalMonth, setPayModalMonth] = useState(currentMonthStr);
  const [payModalGross, setPayModalGross] = useState(0);
  const [payModalAdvanceDeduct, setPayModalAdvanceDeduct] = useState(0);
  const [payModalTotalPayable, setPayModalTotalPayable] = useState(0);
  const [payModalAlreadyPaid, setPayModalAlreadyPaid] = useState(0);
  const [payModalRemainingDue, setPayModalRemainingDue] = useState(0);
  const [payAmountInput, setPayAmountInput] = useState('');
  const [payMode, setPayMode] = useState<'FULL_DUE' | 'PARTIAL'>('FULL_DUE');
  const [payWalletId, setPayWalletId] = useState(wallets[0]?.id || '');
  const [payBonus, setPayBonus] = useState('0');
  const [payFine, setPayFine] = useState('0');
  const [payNotes, setPayNotes] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);

  // Lists
  const activeEmployees = useMemo(() => {
    return employees.filter(e => e.status === 'ACTIVE' || e.status === 'ON_LEAVE');
  }, [employees]);

  const resignedEmployees = useMemo(() => {
    return employees.filter(e => e.status === 'RESIGNED');
  }, [employees]);

  // Departments list for filter
  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach(e => {
      if (e.department && e.department.trim()) set.add(e.department.trim());
    });
    return Array.from(set);
  }, [employees]);

  // Filtered active employees
  const filteredActiveEmployees = useMemo(() => {
    return activeEmployees.filter(emp => {
      const matchSearch =
        searchTerm === '' ||
        emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (emp.nameBn && emp.nameBn.includes(searchTerm)) ||
        emp.employeeCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.phone.includes(searchTerm) ||
        emp.designation.toLowerCase().includes(searchTerm.toLowerCase());

      const matchDept = selectedDept === 'ALL' || emp.department === selectedDept;

      return matchSearch && matchDept;
    });
  }, [activeEmployees, searchTerm, selectedDept]);

  // Filtered resigned employees
  const filteredResignedEmployees = useMemo(() => {
    return resignedEmployees.filter(emp => {
      const matchSearch =
        searchTerm === '' ||
        emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (emp.nameBn && emp.nameBn.includes(searchTerm)) ||
        emp.employeeCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.phone.includes(searchTerm) ||
        emp.designation.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (emp.resignationReason && emp.resignationReason.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchDept = selectedDept === 'ALL' || emp.department === selectedDept;

      return matchSearch && matchDept;
    });
  }, [resignedEmployees, searchTerm, selectedDept]);

  // Totals
  const totalBaseSalaries = activeEmployees.reduce(
    (sum, e) => sum + e.baseSalary + e.houseRentAllowance + e.medicalAllowance + e.conveyanceAllowance,
    0
  );

  const totalAdvanceGiven = advanceSalaries
    .filter(a => !a.isDeducted)
    .reduce((sum, a) => sum + a.amount, 0);

  // Handlers for Add / Edit Employee
  const handleOpenAddEmployee = () => {
    setEditingEmployee(null);
    setName('');
    setNameBn('');
    setPhone('');
    setEmail('');
    setDesignation('Sales Executive');
    setDepartment('Sales');
    setJoiningDate(new Date().toISOString().split('T')[0]);
    setNid('');
    setAddress('');
    setBankAccount('');
    setBaseSalary('');
    setHouseRentAllowance('0');
    setMedicalAllowance('0');
    setConveyanceAllowance('0');
    setIsEmployeeModalOpen(true);
  };

  const handleOpenEditEmployee = (emp: Employee) => {
    setEditingEmployee(emp);
    setName(emp.name);
    setNameBn(emp.nameBn || '');
    setPhone(emp.phone);
    setEmail(emp.email || '');
    setDesignation(emp.designation);
    setDepartment(emp.department);
    setJoiningDate(emp.joiningDate || new Date().toISOString().split('T')[0]);
    setNid(emp.nid || '');
    setAddress(emp.address || '');
    setBankAccount(emp.bankAccount || '');
    setBaseSalary(emp.baseSalary.toString());
    setHouseRentAllowance(emp.houseRentAllowance.toString());
    setMedicalAllowance(emp.medicalAllowance.toString());
    setConveyanceAllowance(emp.conveyanceAllowance.toString());
    setIsEmployeeModalOpen(true);
  };

  const handleSaveEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !baseSalary) {
      showToast(language === 'bn' ? 'নাম ও মূল বেতন প্রদান করুন।' : 'Name and base salary are required.', 'warning');
      return;
    }

    const bSal = parseFloat(baseSalary) || 0;
    const hr = parseFloat(houseRentAllowance) || 0;
    const med = parseFloat(medicalAllowance) || 0;
    const conv = parseFloat(conveyanceAllowance) || 0;

    if (editingEmployee) {
      updateEmployee(editingEmployee.id, {
        name: name.trim(),
        nameBn: nameBn.trim() || undefined,
        phone: phone.trim(),
        email: email.trim() || undefined,
        designation: designation.trim(),
        department: department.trim(),
        joiningDate: joiningDate || editingEmployee.joiningDate,
        nid: nid.trim() || undefined,
        address: address.trim() || undefined,
        bankAccount: bankAccount.trim() || undefined,
        baseSalary: bSal,
        houseRentAllowance: hr,
        medicalAllowance: med,
        conveyanceAllowance: conv,
      });
    } else {
      addEmployee({
        employeeCode: `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
        name: name.trim(),
        nameBn: nameBn.trim() || undefined,
        phone: phone.trim(),
        email: email.trim() || undefined,
        designation: designation.trim(),
        department: department.trim(),
        joiningDate: joiningDate || new Date().toISOString().split('T')[0],
        nid: nid.trim() || undefined,
        address: address.trim() || undefined,
        bankAccount: bankAccount.trim() || undefined,
        baseSalary: bSal,
        houseRentAllowance: hr,
        medicalAllowance: med,
        conveyanceAllowance: conv,
        status: 'ACTIVE',
      });
    }

    setIsEmployeeModalOpen(false);
  };

  // Resignation Handlers
  const handleOpenResignModal = (emp: Employee) => {
    setResigningEmp(emp);
    setResignedDate(new Date().toISOString().split('T')[0]);
    setResignationReason(language === 'bn' ? 'ব্যক্তিগত কারণ (Personal Reason)' : 'Personal Reason');
    setCustomReason('');
    setSettlementNotes('');
    setFinalSettlementPaid(false);
    setFinalSettlementAmount('0');
    setSettlementWalletId(wallets[0]?.id || '');
    setIsResignModalOpen(true);
  };

  const handleConfirmResignation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resigningEmp) return;

    const finalReason =
      resignationReason === 'Other' || resignationReason === 'অন্যান্য'
        ? customReason.trim() || 'Resigned'
        : resignationReason;

    const settlementAmt = parseFloat(finalSettlementAmount) || 0;

    resignEmployee(resigningEmp.id, {
      resignedDate: resignedDate || new Date().toISOString().split('T')[0],
      resignationReason: finalReason,
      settlementNotes: settlementNotes.trim() || undefined,
      finalSettlementAmount: finalSettlementPaid ? settlementAmt : 0,
      finalSettlementPaid: finalSettlementPaid && settlementAmt > 0,
      refundWalletId: finalSettlementPaid && settlementAmt > 0 ? settlementWalletId : undefined,
    });

    setIsResignModalOpen(false);
    setResigningEmp(null);
  };

  // Re-join Employee Handler
  const handleRejoin = (emp: Employee) => {
    const confirmMsg =
      language === 'bn'
        ? `আপনি কি নিশ্চিত যে ${emp.name}-কে পুনরায় সক্রিয় কর্মচারী তালিকায় যুক্ত করতে চান?`
        : `Are you sure you want to reinstate ${emp.name} to the active staff list?`;

    if (window.confirm(confirmMsg)) {
      rejoinEmployee(emp.id);
    }
  };

  // Delete Employee Handler
  const handleDeleteEmp = (emp: Employee) => {
    if (!hasDeletePermission) {
      showToast(language === 'bn' ? 'আপনার এমপ্লয়ি ডিলিট করার অনুমতি নেই' : 'You do not have permission to delete employees', 'error');
      return;
    }
    const confirmMsg =
      language === 'bn'
        ? `আপনি কি নিশ্চিত যে ${emp.name}-এর রেকর্ড স্থায়ীভাবে মুছে ফেলতে চান?`
        : `Are you sure you want to permanently delete ${emp.name}?`;

    if (window.confirm(confirmMsg)) {
      deleteEmployee(emp.id);
    }
  };

  // Print Resignation & Clearance Certificate
  const handlePrintClearance = (emp: Employee) => {
    const duration = calculateDuration(emp.joiningDate, emp.resignedDate, language);
    const todayStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

    openPrintModal({
      type: 'REPORT',
      title: language === 'bn' ? `কর্মচারী ছাড়পত্র ও চূড়ান্ত নিষ্পত্তি - ${emp.name}` : `Clearance & Resignation Settlement - ${emp.name}`,
      data: {
        reportTitle: language === 'bn' ? 'কর্মচারী পদত্যাগ ও চূড়ান্ত ছাড়পত্র সনদ' : 'EMPLOYEE RESIGNATION & CLEARANCE CERTIFICATE',
        period: `${emp.joiningDate} to ${emp.resignedDate || 'N/A'} (${duration})`,
        generatedDate: todayStr,
        filters: [
          { label: language === 'bn' ? 'কর্মচারী কোড' : 'Employee ID', value: emp.employeeCode },
          { label: language === 'bn' ? 'পদবি ও বিভাগ' : 'Designation & Dept', value: `${emp.designation} (${emp.department})` },
          { label: language === 'bn' ? 'যোগদানের তারিখ' : 'Joining Date', value: emp.joiningDate },
          { label: language === 'bn' ? 'পদত্যাগের তারিখ' : 'Resigned Date', value: emp.resignedDate || 'N/A' },
          { label: language === 'bn' ? 'মোট চাকরির মেয়াদ' : 'Tenure Duration', value: duration },
        ],
        kpis: [
          { label: language === 'bn' ? 'সর্বশেষ মূল বেতন' : 'Last Basic Salary', value: emp.baseSalary },
          {
            label: language === 'bn' ? 'চূড়ান্ত নিষ্পত্তি (Settlement)' : 'Final Settlement Paid',
            value: emp.finalSettlementAmount ? emp.finalSettlementAmount : 'N/A',
          },
          {
            label: language === 'bn' ? 'নিষ্পত্তির মাধ্যম' : 'Payment Account',
            value: emp.settlementWalletName || 'Direct Cash',
          },
        ],
        columns: [
          { header: language === 'bn' ? 'বিবরণ / বিষয়' : 'Item / Description', key: 'item', align: 'left' },
          { header: language === 'bn' ? 'তথ্য ও নোট' : 'Details / Remarks', key: 'details', align: 'left' },
          { header: language === 'bn' ? 'স্থিতি' : 'Status', key: 'status', align: 'center' },
        ],
        rows: [
          {
            item: language === 'bn' ? 'পদত্যাগের কারণ' : 'Reason for Resignation',
            details: emp.resignationReason || 'Personal Reasons',
            status: 'ACCEPTED',
          },
          {
            item: language === 'bn' ? 'কোম্পানি সরঞ্জাম ও আইডি হস্তান্তর' : 'Asset & ID Handover',
            details: emp.settlementNotes || 'All office keys, equipment, and access handed over smoothly.',
            status: 'CLEARED',
          },
          {
            item: language === 'bn' ? 'বকেয়া ঋণ / অসমন্বিত অগ্রিম' : 'Pending Advance / Loans',
            details: 'Zero outstanding advance balances.',
            status: 'CLEARED',
          },
          {
            item: language === 'bn' ? 'চূড়ান্ত বেতন ও নিষ্পত্তি' : 'Final Settlement & Accounts',
            details: emp.finalSettlementAmount ? `৳${emp.finalSettlementAmount.toLocaleString()} paid successfully.` : 'All dues settled.',
            status: 'COMPLETED',
          },
        ],
        notes:
          language === 'bn'
            ? `প্রত্যয়ন করা যাচ্ছে যে, ${emp.name} (${emp.designation}) আমাদের প্রতিষ্ঠানে বিশ্বস্ততার সাথে দায়িত্ব পালন করেছেন। তাহার পদত্যাগপত্র গ্রহণ করা হয়েছে এবং যাবতীয় হিসাব ও ছাড়পত্র সম্পন্ন হয়েছে।`
            : `This certifies that ${emp.name} served as ${emp.designation} in ${companySettings.name}. All institutional dues, clearances, and handover procedures have been successfully concluded.`,
      },
    });
  };

  // Export List to CSV
  const handleExportCSV = (isResigned: boolean) => {
    const list = isResigned ? filteredResignedEmployees : filteredActiveEmployees;
    if (list.length === 0) {
      showToast(language === 'bn' ? 'রপ্তানির জন্য কোনো তথ্য নেই।' : 'No records to export.', 'warning');
      return;
    }

    const headers = isResigned
      ? ['Code', 'Name', 'Designation', 'Department', 'Phone', 'Joining Date', 'Resigned Date', 'Duration', 'Reason', 'Settlement (BDT)']
      : ['Code', 'Name', 'Designation', 'Department', 'Phone', 'Base Salary', 'Allowances', 'Gross Salary', 'Joining Date', 'Status'];

    const rows = list.map(emp => {
      const allowances = emp.houseRentAllowance + emp.medicalAllowance + emp.conveyanceAllowance;
      const totalGross = emp.baseSalary + allowances;
      const duration = calculateDuration(emp.joiningDate, emp.resignedDate, 'en');

      if (isResigned) {
        return [
          emp.employeeCode,
          `"${emp.name}"`,
          `"${emp.designation}"`,
          `"${emp.department}"`,
          `"${emp.phone}"`,
          emp.joiningDate,
          emp.resignedDate || '',
          `"${duration}"`,
          `"${emp.resignationReason || ''}"`,
          emp.finalSettlementAmount || 0,
        ].join(',');
      }

      return [
        emp.employeeCode,
        `"${emp.name}"`,
        `"${emp.designation}"`,
        `"${emp.department}"`,
        `"${emp.phone}"`,
        emp.baseSalary,
        allowances,
        totalGross,
        emp.joiningDate,
        emp.status,
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${isResigned ? 'resigned_staff_list' : 'active_employees_list'}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast(language === 'bn' ? 'CSV ফাইল ডাউনলোড সম্পন্ন হয়েছে।' : 'CSV exported successfully.', 'success');
  };

  // Handlers for Advance Salary
  const handleSaveAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(advanceAmount) || 0;
    if (!selectedEmpId || numAmount <= 0) {
      showToast(language === 'bn' ? 'কর্মচারী ও সঠিক অগ্রিম টাকার পরিমাণ দিন।' : 'Select employee and enter valid amount.', 'warning');
      return;
    }

    const targetW = wallets.find(w => w.id === advanceWalletId) || wallets[0];
    if (targetW && targetW.balance < numAmount) {
      showToast(
        language === 'bn'
          ? `"${targetW.name}" ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই! বর্তমান ব্যালেন্স: ৳${targetW.balance.toLocaleString()} | অগ্রিম: ৳${numAmount.toLocaleString()}`
          : `Insufficient balance in "${targetW.name}"! Available: ৳${targetW.balance.toLocaleString()} | Advance: ৳${numAmount.toLocaleString()}`,
        'error'
      );
      return;
    }

    giveAdvanceSalary({
      employeeId: selectedEmpId,
      amount: numAmount,
      walletId: advanceWalletId,
      reason: advanceReason.trim() || 'Salary Advance',
      date: new Date().toISOString().split('T')[0],
    });

    setIsAdvanceModalOpen(false);
    setAdvanceAmount('');
    setAdvanceReason('');
    setSelectedEmpId('');
  };

  // Staff Monthly Payroll Calculations (Rules: 1 month salary once, only remaining due allowed for 2nd time)
  const monthlyStaffPayroll = useMemo(() => {
    return activeEmployees.map(emp => {
      const allowances = emp.houseRentAllowance + emp.medicalAllowance + emp.conveyanceAllowance;
      const grossPay = emp.baseSalary + allowances;

      // All vouchers disbursed for this employee in selected month
      const empVouchersForMonth = payrollHistory.filter(
        p => p.employeeId === emp.id && p.payrollMonth === payrollMonth
      );

      const alreadyPaid = empVouchersForMonth.reduce(
        (sum, p) => sum + (p.paidAmount ?? p.netPay ?? 0),
        0
      );

      let advanceDeduct = 0;
      if (empVouchersForMonth.length > 0) {
        advanceDeduct = empVouchersForMonth[0].advanceDeduction || 0;
      } else {
        const pendingAdv = advanceSalaries
          .filter(a => a.employeeId === emp.id && !a.isDeducted)
          .reduce((sum, a) => sum + a.amount, 0);
        advanceDeduct = pendingAdv;
      }

      const totalPayable = Math.max(0, grossPay - advanceDeduct);
      const remainingDue = Math.max(0, totalPayable - alreadyPaid);
      const status: 'PAID' | 'PARTIAL' | 'UNPAID' =
        remainingDue === 0 ? 'PAID' : alreadyPaid > 0 ? 'PARTIAL' : 'UNPAID';

      return {
        emp,
        grossPay,
        allowances,
        advanceDeduct,
        totalPayable,
        alreadyPaid,
        remainingDue,
        status,
        installmentCount: empVouchersForMonth.length,
        vouchers: empVouchersForMonth,
      };
    });
  }, [activeEmployees, payrollHistory, advanceSalaries, payrollMonth]);

  // Aggregate stats for selected month
  const monthlyTotals = useMemo(() => {
    const totalPayable = monthlyStaffPayroll.reduce((s, item) => s + item.totalPayable, 0);
    const totalPaid = monthlyStaffPayroll.reduce((s, item) => s + item.alreadyPaid, 0);
    const totalRemainingDue = monthlyStaffPayroll.reduce((s, item) => s + item.remainingDue, 0);
    const fullyPaidCount = monthlyStaffPayroll.filter(item => item.status === 'PAID').length;
    const partialCount = monthlyStaffPayroll.filter(item => item.status === 'PARTIAL').length;
    const unpaidCount = monthlyStaffPayroll.filter(item => item.status === 'UNPAID').length;

    return {
      totalPayable,
      totalPaid,
      totalRemainingDue,
      fullyPaidCount,
      partialCount,
      unpaidCount,
      totalStaff: monthlyStaffPayroll.length,
    };
  }, [monthlyStaffPayroll]);

  // Attendance Map for selected daily date
  const attendanceMapForDate = useMemo(() => {
    const map = new Map<string, EmployeeAttendance>();
    (employeeAttendances || []).forEach(att => {
      if (att.date === attendanceDate) {
        map.set(att.employeeId, att);
      }
    });
    return map;
  }, [employeeAttendances, attendanceDate]);

  // Filtered employees for Daily Attendance
  const filteredAttendanceEmployees = useMemo(() => {
    const q = attendanceSearch.trim().toLowerCase();
    return activeEmployees.filter(emp => {
      const matchSearch =
        !q ||
        emp.name.toLowerCase().includes(q) ||
        (emp.nameBn && emp.nameBn.toLowerCase().includes(q)) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.phone.includes(q) ||
        emp.designation.toLowerCase().includes(q);
      const matchDept = attendanceDept === 'ALL' || emp.department === attendanceDept;
      return matchSearch && matchDept;
    });
  }, [activeEmployees, attendanceSearch, attendanceDept]);

  // Daily Attendance KPIs
  const dailyAttendanceStats = useMemo(() => {
    let presentCount = 0;
    let absentCount = 0;
    activeEmployees.forEach(emp => {
      const rec = attendanceMapForDate.get(emp.id);
      if (rec?.status === 'PRESENT') presentCount += 1;
      else if (rec?.status === 'ABSENT') absentCount += 1;
    });
    const unmarkedCount = Math.max(0, activeEmployees.length - presentCount - absentCount);
    return {
      total: activeEmployees.length,
      presentCount,
      absentCount,
      unmarkedCount,
    };
  }, [activeEmployees, attendanceMapForDate]);

  // Monthly Attendance Report Rows for selected `attendanceReportMonth`
  const monthlyAttendanceReportRows = useMemo(() => {
    const q = attendanceSearch.trim().toLowerCase();
    const monthRecords = (employeeAttendances || []).filter(
      att => (att.month || (att.date ? att.date.slice(0, 7) : '')) === attendanceReportMonth
    );

    const byEmp = new Map<string, EmployeeAttendance[]>();
    monthRecords.forEach(rec => {
      const arr = byEmp.get(rec.employeeId) || [];
      arr.push(rec);
      byEmp.set(rec.employeeId, arr);
    });

    // Include all active employees plus any employee who has records in the selected month
    const candidateMap = new Map<string, Employee>();
    activeEmployees.forEach(e => candidateMap.set(e.id, e));
    employees.forEach(e => {
      if (byEmp.has(e.id) && !candidateMap.has(e.id)) {
        candidateMap.set(e.id, e);
      }
    });

    return Array.from(candidateMap.values())
      .filter(emp => {
        const matchSearch =
          !q ||
          emp.name.toLowerCase().includes(q) ||
          (emp.nameBn && emp.nameBn.toLowerCase().includes(q)) ||
          emp.employeeCode.toLowerCase().includes(q) ||
          emp.phone.includes(q) ||
          emp.designation.toLowerCase().includes(q);
        const matchDept = attendanceDept === 'ALL' || emp.department === attendanceDept;
        return matchSearch && matchDept;
      })
      .map(emp => {
        const recs = byEmp.get(emp.id) || [];
        const presentDays = recs.filter(r => r.status === 'PRESENT').length;
        const absentRecords = recs
          .filter(r => r.status === 'ABSENT')
          .sort((a, b) => a.date.localeCompare(b.date));
        const absentDays = absentRecords.length;
        const totalRecorded = presentDays + absentDays;
        const attendanceRate = totalRecorded > 0 ? Math.round((presentDays / totalRecorded) * 100) : null;

        return {
          emp,
          presentDays,
          absentDays,
          absentRecords,
          totalRecorded,
          attendanceRate,
        };
      })
      .filter(row => !showOnlyAbsentInReport || row.absentDays > 0);
  }, [employeeAttendances, attendanceReportMonth, activeEmployees, employees, attendanceSearch, attendanceDept, showOnlyAbsentInReport]);

  const monthlyAttendanceSummary = useMemo(() => {
    const totalStaff = monthlyAttendanceReportRows.length;
    const totalPresentDays = monthlyAttendanceReportRows.reduce((s, r) => s + r.presentDays, 0);
    const totalAbsentDays = monthlyAttendanceReportRows.reduce((s, r) => s + r.absentDays, 0);
    const employeesWithAbsences = monthlyAttendanceReportRows.filter(r => r.absentDays > 0).length;
    const totalMarks = totalPresentDays + totalAbsentDays;
    const avgAttendanceRate = totalMarks > 0 ? Math.round((totalPresentDays / totalMarks) * 100) : 0;

    return {
      totalStaff,
      totalPresentDays,
      totalAbsentDays,
      employeesWithAbsences,
      avgAttendanceRate,
    };
  }, [monthlyAttendanceReportRows]);

  // Payroll Month Attendance lookup for subtle badge in Payroll table
  const payrollMonthAttendanceMap = useMemo(() => {
    const map = new Map<string, { present: number; absent: number }>();
    (employeeAttendances || []).forEach(att => {
      const m = att.month || (att.date ? att.date.slice(0, 7) : '');
      if (m !== payrollMonth) return;
      const cur = map.get(att.employeeId) || { present: 0, absent: 0 };
      if (att.status === 'PRESENT') cur.present += 1;
      else if (att.status === 'ABSENT') cur.absent += 1;
      map.set(att.employeeId, cur);
    });
    return map;
  }, [employeeAttendances, payrollMonth]);

  const handleToggleEmployeeAttendance = (emp: Employee, status: AttendanceStatus) => {
    const existing = attendanceMapForDate.get(emp.id);
    const draftKey = `${attendanceDate}_${emp.id}`;
    const currentNote =
      absenceNoteDrafts[draftKey] !== undefined
        ? absenceNoteDrafts[draftKey]
        : existing?.note || '';

    saveEmployeeAttendance({
      employeeId: emp.id,
      date: attendanceDate,
      status,
      note: status === 'ABSENT' ? currentNote : '',
    });

    if (status === 'PRESENT') {
      setAbsenceNoteDrafts(prev => {
        const next = { ...prev };
        delete next[draftKey];
        return next;
      });
    } else if (absenceNoteDrafts[draftKey] === undefined) {
      setAbsenceNoteDrafts(prev => ({
        ...prev,
        [draftKey]: existing?.note || '',
      }));
    }
  };

  const handleSaveAbsenceNoteForDate = (emp: Employee, dateStr: string, noteText: string) => {
    saveEmployeeAttendance({
      employeeId: emp.id,
      date: dateStr,
      status: 'ABSENT',
      note: noteText,
    });
  };

  const handleMarkUnmarkedAllPresent = () => {
    const unmarkedIds = filteredAttendanceEmployees
      .filter(emp => !attendanceMapForDate.has(emp.id))
      .map(emp => emp.id);

    if (unmarkedIds.length > 0) {
      markBulkAttendance(attendanceDate, 'PRESENT', undefined, unmarkedIds);
      return;
    }

    const allFilteredIds = filteredAttendanceEmployees.map(emp => emp.id);
    if (allFilteredIds.length === 0) {
      showToast(language === 'bn' ? 'কোনো সক্রিয় কর্মচারী নেই।' : 'No active employees found.', 'warning');
      return;
    }
    markBulkAttendance(attendanceDate, 'PRESENT', undefined, allFilteredIds);
  };

  const handleExportAttendanceReportCSV = () => {
    const headers = [
      'Month',
      'Employee Code',
      'Employee Name',
      'Designation',
      'Department',
      'Present Days',
      'Absent Days',
      'Total Recorded Days',
      'Attendance %',
      'Absent Dates & Notes',
    ];

    const rows = monthlyAttendanceReportRows.map(r => {
      const notesSummary = r.absentRecords
        .map(a => `${a.date}${a.note ? ` (${a.note})` : ' (No note)'}`)
        .join(' | ');
      return [
        attendanceReportMonth,
        r.emp.employeeCode,
        r.emp.name,
        r.emp.designation,
        r.emp.department,
        r.presentDays,
        r.absentDays,
        r.totalRecorded,
        r.attendanceRate !== null ? `${r.attendanceRate}%` : '-',
        notesSummary || '-',
      ];
    });

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `attendance_report_${attendanceReportMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(language === 'bn' ? 'উপস্থিতি রিপোর্ট CSV ডাউনলোড সম্পন্ন হয়েছে।' : 'Attendance report CSV exported.', 'success');
  };

  const handlePrintAttendanceReport = () => {
    const todayStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    openPrintModal({
      type: 'REPORT',
      title: language === 'bn' ? `মাসিক উপস্থিতি ও অনুপস্থিতি রিপোর্ট (${attendanceReportMonth})` : `Monthly Attendance & Absence Report (${attendanceReportMonth})`,
      data: {
        reportTitle: language === 'bn' ? `মাসিক কর্মচারী উপস্থিতি ও অনুপস্থিতি রিপোর্ট (${attendanceReportMonth})` : `MONTHLY EMPLOYEE ATTENDANCE & ABSENCE REPORT (${attendanceReportMonth})`,
        period: attendanceReportMonth,
        generatedDate: todayStr,
        filters: [
          { label: language === 'bn' ? 'নির্বাচিত মাস' : 'Selected Month', value: attendanceReportMonth },
          { label: language === 'bn' ? 'বিভাগ' : 'Department', value: attendanceDept === 'ALL' ? (language === 'bn' ? 'সকল বিভাগ' : 'All Departments') : attendanceDept },
        ],
        kpis: [
          { label: language === 'bn' ? 'মোট কর্মচারী' : 'Total Staff', value: monthlyAttendanceSummary.totalStaff },
          { label: language === 'bn' ? 'মোট উপস্থিত দিন' : 'Total Present Days', value: monthlyAttendanceSummary.totalPresentDays },
          { label: language === 'bn' ? 'মোট অনুপস্থিত দিন' : 'Total Absent Days', value: monthlyAttendanceSummary.totalAbsentDays },
          { label: language === 'bn' ? 'গড় উপস্থিতি হার' : 'Attendance Rate', value: `${monthlyAttendanceSummary.avgAttendanceRate}%` },
        ],
        columns: [
          { header: language === 'bn' ? 'কোড' : 'Code', key: 'code', align: 'left' },
          { header: language === 'bn' ? 'কর্মচারী ও পদবি' : 'Employee & Role', key: 'name', align: 'left' },
          { header: language === 'bn' ? 'উপস্থিত' : 'Present', key: 'present', align: 'center' },
          { header: language === 'bn' ? 'অনুপস্থিত' : 'Absent', key: 'absent', align: 'center' },
          { header: language === 'bn' ? 'হার' : 'Rate', key: 'rate', align: 'center' },
          { header: language === 'bn' ? 'অনুপস্থিতির তারিখ ও নোট' : 'Absent Dates & Notes', key: 'notes', align: 'left' },
        ],
        rows: monthlyAttendanceReportRows.map(r => ({
          code: r.emp.employeeCode,
          name: `${r.emp.name}${r.emp.nameBn ? ` (${r.emp.nameBn})` : ''} - ${r.emp.designation}`,
          present: language === 'bn' ? `${r.presentDays} দিন` : `${r.presentDays} d`,
          absent: language === 'bn' ? `${r.absentDays} দিন` : `${r.absentDays} d`,
          rate: r.attendanceRate !== null ? `${r.attendanceRate}%` : '-',
          notes:
            r.absentRecords.length > 0
              ? r.absentRecords.map(a => `${a.date}: ${a.note || (language === 'bn' ? 'নোট নেই' : 'No note')}`).join(' | ')
              : '-',
        })),
      },
    });
  };

  // Open Salary Payment / Due Payment Modal for Single Employee
  const handleOpenPaySalaryModal = (item: typeof monthlyStaffPayroll[0]) => {
    // RULE 1: If salary is already paid in full, do NOT allow 2nd payment
    if (item.remainingDue <= 0) {
      showToast(
        language === 'bn'
          ? `🚫 ${item.emp.name}-এর ${payrollMonth} মাসের বেতন ইতোমধ্যে সম্পূর্ণ পরিশোধিত (৳${item.alreadyPaid.toLocaleString()})! এই মাসের বেতন আর দ্বিতীয়বার দেওয়া যাবে না।`
          : `Salary for ${payrollMonth} has already been fully paid to ${item.emp.name}. Cannot pay again.`,
        'warning'
      );
      return;
    }

    setPayingEmp(item.emp);
    setPayModalMonth(payrollMonth);
    setPayModalGross(item.grossPay);
    setPayModalAdvanceDeduct(item.advanceDeduct);
    setPayModalTotalPayable(item.totalPayable);
    setPayModalAlreadyPaid(item.alreadyPaid);
    setPayModalRemainingDue(item.remainingDue);
    setPayAmountInput(item.remainingDue.toString());
    setPayMode('FULL_DUE');
    setPayWalletId(payrollWalletId || wallets[0]?.id || '');
    setPayBonus('0');
    setPayFine('0');
    setPayNotes(
      item.alreadyPaid > 0
        ? (language === 'bn' ? `${payrollMonth} মাসের ২য় কিস্তি বকেয়া বেতন পরিশোধ` : `2nd installment due settlement for ${payrollMonth}`)
        : `${payrollMonth} মাসের বেতন`
    );
    setPayDate(new Date().toISOString().split('T')[0]);
    setIsPaySalaryModalOpen(true);
  };

  // Confirm Single Employee Salary / Due Payment
  const handleConfirmPaySalary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingEmp) return;

    const numAmount = parseFloat(payAmountInput) || 0;
    const numBonus = parseFloat(payBonus) || 0;
    const numFine = parseFloat(payFine) || 0;

    if (numAmount <= 0) {
      showToast(language === 'bn' ? 'সঠিক টাকার পরিমাণ দিন!' : 'Enter valid amount!', 'warning');
      return;
    }

    // RULE 2: If there is remaining due, payment amount cannot exceed remaining due
    if (numAmount > payModalRemainingDue) {
      showToast(
        language === 'bn'
          ? `⚠️ প্রদেয় টাকা (৳${numAmount.toLocaleString()}) অবশিষ্ট বকেয়ার (৳${payModalRemainingDue.toLocaleString()}) চেয়ে বেশি হতে পারে না!`
          : `Amount exceeds remaining due of ৳${payModalRemainingDue.toLocaleString()}!`,
        'error'
      );
      return;
    }

    const success = payEmployeeSalary({
      employeeId: payingEmp.id,
      payrollMonth: payModalMonth,
      amount: numAmount,
      walletId: payWalletId,
      bonus: numBonus > 0 ? numBonus : undefined,
      fineDeduction: numFine > 0 ? numFine : undefined,
      notes: payNotes.trim() || undefined,
      paymentDate: payDate,
    });

    if (success) {
      setIsPaySalaryModalOpen(false);
      setPayingEmp(null);
    }
  };

  // Handler for Bulk Payroll Process (only disburses to employees who have due > 0)
  const handleProcessBulkPayroll = () => {
    if (activeEmployees.length === 0) {
      showToast(language === 'bn' ? 'কোনো সক্রিয় কর্মচারী পাওয়া যায়নি' : 'No active employees found', 'warning');
      return;
    }

    if (monthlyTotals.totalRemainingDue <= 0) {
      showToast(
        language === 'bn'
          ? `🔒 ${payrollMonth} মাসের সকল কর্মচারীর বেতন ইতোমধ্যে সম্পূর্ণ পরিশোধিত হয়েছে। ২য় বার কোনো অতিরিক্ত বেতন প্রয়োজন নেই।`
          : `All employees are already fully paid for ${payrollMonth}.`,
        'warning'
      );
      return;
    }

    const targetW = wallets.find(w => w.id === payrollWalletId) || wallets[0];
    if (targetW && targetW.balance < monthlyTotals.totalRemainingDue) {
      showToast(
        language === 'bn'
          ? `"${targetW.name}" ওয়ালেটে পে-রোলের পর্যাপ্ত ব্যালেন্স নেই! প্রয়োজন: ৳${monthlyTotals.totalRemainingDue.toLocaleString()} | আছে: ৳${targetW.balance.toLocaleString()}`
          : `Insufficient balance in "${targetW.name}"! Required: ৳${monthlyTotals.totalRemainingDue.toLocaleString()} | Available: ৳${targetW.balance.toLocaleString()}`,
        'error'
      );
      return;
    }

    processMonthlyPayroll(payrollMonth, payrollWalletId);
  };

  // Print Salary Payslip
  const handlePrintPayslip = (entry: PayrollEntry) => {
    openPrintModal({
      type: 'PAYSLIP',
      title: `Salary Payslip - ${entry.employeeName} (${entry.payrollMonth})`,
      data: entry,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Header with Title & Top Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <span>{language === 'bn' ? 'এইচআর ও পে-রোল ম্যানেজমেন্ট' : 'HR & Payroll Management'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'bn'
              ? 'কর্মরত কর্মচারী তালিকা, রিজাইনড স্টাফ রেজিস্টার, অগ্রিম প্রদান ও মাসিক পে-রোল স্লিপ'
              : 'Active staff directory, resigned employees archive, advance disbursements, and payroll slip billing'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setSubTab('attendance')}
            className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'উপস্থিতি ও অনুপস্থিতি নোট' : 'Attendance & Notes'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedEmpId('');
              setIsAdvanceModalOpen(true);
            }}
            className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'অগ্রিম বেতন প্রদান' : 'Disburse Advance'}</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAddEmployee}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'নতুন কর্মচারী যুক্ত করুন' : 'Add Employee'}</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">
              {language === 'bn' ? 'কর্মরত কর্মচারী' : 'Active Staff'}
            </span>
            <span className="p-1.5 bg-blue-50 dark:bg-blue-950/50 text-blue-600 rounded-lg">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-1">
            {activeEmployees.length} <span className="text-xs text-slate-400 font-normal font-sans">{language === 'bn' ? 'জন' : 'Persons'}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 truncate">
            {language === 'bn' ? 'মাসিক মূল বেতন:' : 'Monthly Basic:'} {formatCurrency(totalBaseSalaries)}
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-950/60 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold uppercase tracking-wider">
              {language === 'bn' ? 'রিজাইনড / প্রাক্তন স্টাফ' : 'Resigned Staff'}
            </span>
            <span className="p-1.5 bg-rose-50 dark:bg-rose-950/50 text-rose-600 rounded-lg">
              <UserX className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono mt-1">
            {resignedEmployees.length} <span className="text-xs text-slate-400 font-normal font-sans">{language === 'bn' ? 'জন' : 'Persons'}</span>
          </div>
          <div className="text-[11px] text-rose-500/80 mt-1">
            {language === 'bn' ? 'আলাদা তালিকায় সংরক্ষিত' : 'Archived in separate list'}
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-950/60 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold uppercase tracking-wider">
              {language === 'bn' ? 'অসমন্বিত অগ্রিম' : 'Undeducted Advance'}
            </span>
            <span className="p-1.5 bg-amber-50 dark:bg-amber-950/50 text-amber-600 rounded-lg">
              <TrendingDown className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-amber-600 font-mono mt-1">
            {formatCurrency(totalAdvanceGiven)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {language === 'bn' ? 'পে-রোলে সমন্বয়যোগ্য' : 'Deductible in payroll'}
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-950/60 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold uppercase tracking-wider">
              {language === 'bn' ? 'পরিশোধিত পে-রোল' : 'Disbursed Payroll'}
            </span>
            <span className="p-1.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black text-emerald-600 font-mono mt-1">
            {payrollHistory.length} <span className="text-xs text-slate-400 font-normal font-sans">{language === 'bn' ? 'টি ভাউচার' : 'Vouchers'}</span>
          </div>
          <div className="text-[11px] text-emerald-600/80 mt-1">
            {language === 'bn' ? 'ডে-বুক স্বয়ংক্রিয় সিঙ্ক' : 'Auto Day-Book linked'}
          </div>
        </div>
      </div>

      {/* HR Sub-Tab Navigation Bar */}
      <div className="flex items-center flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setSubTab('employees')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
            subTab === 'employees'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{language === 'bn' ? '১. কর্মরত কর্মচারী' : '1. Active Staff'}</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
              subTab === 'employees'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {activeEmployees.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('attendance')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
            subTab === 'attendance'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          <span>{language === 'bn' ? '২. উপস্থিতি ও অনুপস্থিতি রিপোর্ট' : '2. Attendance & Absence Report'}</span>
          {dailyAttendanceStats.absentCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                subTab === 'attendance'
                  ? 'bg-white/20 text-white'
                  : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
              }`}
            >
              {dailyAttendanceStats.absentCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('advance')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
            subTab === 'advance'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>{language === 'bn' ? '৩. অগ্রিম বেতন লেজার' : '3. Advance Salary'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('payroll')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
            subTab === 'payroll'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{language === 'bn' ? '৪. মাসিক পে-রোল' : '4. Monthly Payroll'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('resigned')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
            subTab === 'resigned'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <UserX className="w-4 h-4" />
          <span>{language === 'bn' ? '৫. রিজাইনড / প্রাক্তন' : '5. Resigned Staff'}</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
              subTab === 'resigned'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {resignedEmployees.length}
          </span>
        </button>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* SUBTAB 1: ACTIVE EMPLOYEES DIRECTORY                          */}
      {/* ------------------------------------------------------------- */}
      {subTab === 'employees' && (
        <div className="space-y-4">
          {/* Search & Filter Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex flex-1 items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={language === 'bn' ? 'নাম, কোড, মোবাইল বা পদবি দিয়ে খুঁজুন...' : 'Search by name, code, phone, role...'}
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white"
                />
              </div>

              {departments.length > 0 && (
                <select
                  value={selectedDept}
                  onChange={e => setSelectedDept(e.target.value)}
                  className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="ALL">{language === 'bn' ? 'সকল বিভাগ (All Dept)' : 'All Departments'}</option>
                  {departments.map(d => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => handleExportCSV(false)}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {/* Active Employees Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 text-[11px] uppercase font-bold border-b border-slate-200 dark:border-slate-700">
                    <th className="py-3.5 px-4">{language === 'bn' ? 'কর্মচারী' : 'Employee'}</th>
                    <th className="py-3.5 px-4">{language === 'bn' ? 'পদবি ও বিভাগ' : 'Role & Department'}</th>
                    <th className="py-3.5 px-4">{language === 'bn' ? 'যোগদান ও চাকরির মেয়াদ' : 'Joining & Tenure'}</th>
                    <th className="py-3.5 px-4 text-right">{language === 'bn' ? 'মূল বেতন' : 'Base Salary'}</th>
                    <th className="py-3.5 px-4 text-right">{language === 'bn' ? 'ভাতা' : 'Allowances'}</th>
                    <th className="py-3.5 px-4 text-right">{language === 'bn' ? 'মোট গ্রস বেতন' : 'Total Gross'}</th>
                    <th className="py-3.5 px-4 text-center">{language === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                    <th className="py-3.5 px-4 text-right">{language === 'bn' ? 'একশন' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredActiveEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                        <p className="font-semibold text-sm">
                          {language === 'bn' ? 'কোনো সক্রিয় কর্মচারী পাওয়া যায়নি' : 'No active employees found'}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          {language === 'bn' ? 'নতুন কর্মচারী যোগ করতে উপরের বাটনে ক্লিক করুন।' : 'Click Add Employee to create a new staff record.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredActiveEmployees.map(emp => {
                      const allowances = emp.houseRentAllowance + emp.medicalAllowance + emp.conveyanceAllowance;
                      const totalGross = emp.baseSalary + allowances;
                      const tenure = calculateDuration(emp.joiningDate, undefined, language);

                      return (
                        <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center text-xs shrink-0">
                                {emp.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                  <span>{emp.name}</span>
                                  {emp.nameBn && <span className="text-slate-400 font-normal text-[11px]">({emp.nameBn})</span>}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                                  <span>{emp.employeeCode}</span>
                                  <span>•</span>
                                  <span>{emp.phone}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">{emp.designation}</div>
                            <div className="text-[10px] text-slate-400">{emp.department}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                              {emp.joiningDate || '-'}
                            </div>
                            <div className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">{tenure}</div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 dark:text-white">
                            {formatCurrency(emp.baseSalary)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-slate-500">
                            {formatCurrency(allowances)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-blue-600 dark:text-blue-400">
                            {formatCurrency(totalGross)}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <Badge status={emp.status} />
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedEmpId(emp.id);
                                  setIsAdvanceModalOpen(true);
                                }}
                                className="p-1.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 rounded cursor-pointer transition-colors"
                                title={language === 'bn' ? 'অগ্রিম বেতন দিন' : 'Disburse Advance'}
                              >
                                <DollarSign className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditEmployee(emp)}
                                className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded cursor-pointer transition-colors"
                                title={language === 'bn' ? 'তথ্য এডিট করুন' : 'Edit Employee'}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenResignModal(emp)}
                                className="p-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 rounded cursor-pointer transition-colors font-semibold"
                                title={language === 'bn' ? 'কর্মচারী রিজাইন / পদত্যাগ করান' : 'Mark as Resigned'}
                              >
                                <UserX className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SUBTAB 2: RESIGNED / FORMER EMPLOYEES SEPARATE LIST            */}
      {/* ------------------------------------------------------------- */}
      {subTab === 'resigned' && (
        <div className="space-y-4">
          {/* Header & Filter Controls for Resigned Staff */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-rose-200 dark:border-rose-950/60">
            <div className="flex flex-1 items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={language === 'bn' ? 'রিজাইনড কর্মচারী বা কারণ দিয়ে খুঁজুন...' : 'Search resigned staff or reasons...'}
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white"
                />
              </div>

              {departments.length > 0 && (
                <select
                  value={selectedDept}
                  onChange={e => setSelectedDept(e.target.value)}
                  className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="ALL">{language === 'bn' ? 'সকল বিভাগ' : 'All Departments'}</option>
                  {departments.map(d => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => handleExportCSV(true)}
                className="px-3 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'রিপোর্ট এক্সপোর্ট (CSV)' : 'Export CSV'}</span>
              </button>
            </div>
          </div>

          {/* Resigned Employees Dedicated Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-rose-50/50 dark:bg-rose-950/30 text-slate-600 dark:text-slate-300 text-[11px] uppercase font-bold border-b border-slate-200 dark:border-slate-700">
                    <th className="py-3.5 px-4">{language === 'bn' ? 'প্রাক্তন কর্মচারী' : 'Former Staff'}</th>
                    <th className="py-3.5 px-4">{language === 'bn' ? 'পদবি ও বিভাগ' : 'Role & Department'}</th>
                    <th className="py-3.5 px-4">{language === 'bn' ? 'চাকরির সময়কাল (যোগদান ➔ পদত্যাগ)' : 'Service Period'}</th>
                    <th className="py-3.5 px-4">{language === 'bn' ? 'পদত্যাগের কারণ ও নোট' : 'Resignation Reason'}</th>
                    <th className="py-3.5 px-4 text-right">{language === 'bn' ? 'চূড়ান্ত নিষ্পত্তি (Settlement)' : 'Final Settlement'}</th>
                    <th className="py-3.5 px-4 text-center">{language === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                    <th className="py-3.5 px-4 text-right">{language === 'bn' ? 'একশন' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredResignedEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-16 text-center text-slate-400">
                        <UserX className="w-10 h-10 mx-auto mb-2 opacity-30 text-rose-500" />
                        <p className="font-semibold text-sm text-slate-700 dark:text-slate-300">
                          {language === 'bn' ? 'বর্তমানে কোনো রিজাইনড বা প্রাক্তন কর্মচারী নেই' : 'No resigned employees recorded'}
                        </p>
                        <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                          {language === 'bn'
                            ? 'কর্মরত কর্মচারী তালিকা থেকে কোনো স্টাফ রিজাইন দিলে তার সমস্ত হিস্ট্রি এবং ছাড়পত্র এই আলাদা লিস্টে স্বয়ংক্রিয়ভাবে চলে আসবে।'
                            : 'When an employee resigns from the active list, their service history, clearance, and records will be neatly organized here.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredResignedEmployees.map(emp => {
                      const duration = calculateDuration(emp.joiningDate, emp.resignedDate, language);

                      return (
                        <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold flex items-center justify-center text-xs shrink-0">
                                {emp.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 dark:text-white">
                                  {emp.name}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                                  <span>{emp.employeeCode}</span>
                                  <span>•</span>
                                  <span>{emp.phone}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">{emp.designation}</div>
                            <div className="text-[10px] text-slate-400">{emp.department}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                              <span>{emp.joiningDate || '-'}</span> ➔ <span className="font-bold text-rose-600 dark:text-rose-400">{emp.resignedDate || '-'}</span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-semibold mt-0.5">
                              {language === 'bn' ? 'মোট চাকরির মেয়াদ:' : 'Total Duration:'} <span className="text-blue-600 dark:text-blue-400">{duration}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {emp.resignationReason || 'Personal Reason'}
                            </div>
                            {emp.settlementNotes && (
                              <div className="text-[10px] text-slate-400 truncate mt-0.5" title={emp.settlementNotes}>
                                {emp.settlementNotes}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {emp.finalSettlementPaid && (emp.finalSettlementAmount || 0) > 0 ? (
                              <div>
                                <div className="font-mono font-bold text-emerald-600">
                                  {formatCurrency(emp.finalSettlementAmount || 0)}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {emp.settlementWalletName || 'Cash'}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400 font-mono text-[11px]">-</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <Badge status="RESIGNED" />
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handlePrintClearance(emp)}
                                className="p-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 rounded cursor-pointer transition-colors"
                                title={language === 'bn' ? 'ছাড়পত্র সনদ প্রিন্ট করুন' : 'Print Clearance Certificate'}
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejoin(emp)}
                                className="p-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 rounded cursor-pointer transition-colors"
                                title={language === 'bn' ? 'পুনরায় নিয়োগ / সক্রিয় করুন' : 'Reinstate / Re-join'}
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditEmployee(emp)}
                                className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded cursor-pointer transition-colors"
                                title={language === 'bn' ? 'তথ্য এডিট করুন' : 'Edit Record'}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              {hasDeletePermission && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEmp(emp)}
                                  className="p-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 rounded cursor-pointer transition-colors"
                                  title={language === 'bn' ? 'রেকর্ড মুছে ফেলুন' : 'Delete'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SUBTAB: ATTENDANCE & MONTHLY ABSENCE REPORT                   */}
      {/* ------------------------------------------------------------- */}
      {subTab === 'attendance' && (
        <div className="space-y-6">
          {/* Panel 1: Daily Attendance & Absence Note Entry */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-indigo-50/70 to-blue-50/40 dark:from-indigo-950/30 dark:to-slate-900">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
                  <CalendarCheck className="w-5 h-5 text-indigo-600" />
                  <span>{language === 'bn' ? 'দৈনিক উপস্থিতি ও অনুপস্থিতির নোট এন্ট্রি' : 'Daily Attendance & Absence Note Entry'}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === 'bn'
                    ? 'কোন কর্মচারী অনুপস্থিত থাকলে "অনুপস্থিত" বাটনে ক্লিক করে সরাসরি অনুপস্থিতির কারণ/নোট লিখে সেভ করুন।'
                    : 'Mark each employee Present or Absent for the selected date and write an absence reason note whenever absent.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {language === 'bn' ? 'তারিখ:' : 'Date:'}
                  </span>
                  <input
                    type="date"
                    value={attendanceDate}
                    onChange={e => {
                      const nextDate = e.target.value || todayLocalStr;
                      setAttendanceDate(nextDate);
                      if (nextDate.length >= 7) {
                        setAttendanceReportMonth(nextDate.slice(0, 7));
                      }
                    }}
                    className="bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleMarkUnmarkedAllPresent}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {dailyAttendanceStats.unmarkedCount > 0
                      ? (language === 'bn'
                          ? `বাকিদের উপস্থিত করুন (${dailyAttendanceStats.unmarkedCount})`
                          : `Mark Unmarked Present (${dailyAttendanceStats.unmarkedCount})`)
                      : (language === 'bn' ? 'সবাইকে উপস্থিত করুন' : 'Mark All Present')}
                  </span>
                </button>
              </div>
            </div>

            {/* Filter & Daily Summary Bar */}
            <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/50">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={attendanceSearch}
                    onChange={e => setAttendanceSearch(e.target.value)}
                    placeholder={language === 'bn' ? 'কর্মচারীর নাম, কোড বা পদবি খুঁজুন...' : 'Search employee name, code, role...'}
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white"
                  />
                </div>

                {departments.length > 0 && (
                  <select
                    value={attendanceDept}
                    onChange={e => setAttendanceDept(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white cursor-pointer"
                  >
                    <option value="ALL">{language === 'bn' ? 'সকল বিভাগ' : 'All Departments'}</option>
                    {departments.map(d => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                  {language === 'bn' ? 'মোট:' : 'Total:'} <strong className="font-mono">{dailyAttendanceStats.total}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800">
                  {language === 'bn' ? 'উপস্থিত:' : 'Present:'} <strong className="font-mono">{dailyAttendanceStats.presentCount}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold border border-rose-200 dark:border-rose-800">
                  {language === 'bn' ? 'অনুপস্থিত:' : 'Absent:'} <strong className="font-mono">{dailyAttendanceStats.absentCount}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-semibold border border-amber-200 dark:border-amber-800">
                  {language === 'bn' ? 'বাকি:' : 'Unmarked:'} <strong className="font-mono">{dailyAttendanceStats.unmarkedCount}</strong>
                </span>
              </div>
            </div>

            {/* Daily Attendance List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAttendanceEmployees.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-semibold">
                    {language === 'bn' ? 'কোনো সক্রিয় কর্মচারী পাওয়া যায়নি' : 'No active employees found'}
                  </p>
                </div>
              ) : (
                filteredAttendanceEmployees.map(emp => {
                  const rec = attendanceMapForDate.get(emp.id);
                  const draftKey = `${attendanceDate}_${emp.id}`;
                  const draftNote =
                    absenceNoteDrafts[draftKey] !== undefined
                      ? absenceNoteDrafts[draftKey]
                      : rec?.note || '';
                  const isPresent = rec?.status === 'PRESENT';
                  const isAbsent = rec?.status === 'ABSENT';
                  const hasUnsavedNoteChange = isAbsent && (draftNote.trim() !== (rec?.note || '').trim());

                  return (
                    <div
                      key={emp.id}
                      className={`p-3.5 sm:px-5 transition-colors ${
                        isAbsent
                          ? 'bg-rose-50/40 dark:bg-rose-950/15'
                          : isPresent
                          ? 'bg-emerald-50/20 dark:bg-emerald-950/10'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-full font-bold flex items-center justify-center text-xs shrink-0 ${
                              isAbsent
                                ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
                                : isPresent
                                ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {emp.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                              <span>{emp.name}</span>
                              {emp.nameBn && <span className="text-slate-500 text-xs">({emp.nameBn})</span>}
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                {emp.employeeCode}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap">
                              <span>{emp.designation}</span>
                              {emp.department && (
                                <>
                                  <span>•</span>
                                  <span>{emp.department}</span>
                                </>
                              )}
                              {emp.phone && (
                                <>
                                  <span>•</span>
                                  <span className="font-mono">{emp.phone}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Status Toggle Buttons */}
                        <div className="flex items-center gap-2 flex-wrap shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleEmployeeAttendance(emp, 'PRESENT')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                              isPresent
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400 hover:text-emerald-600'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{language === 'bn' ? 'উপস্থিত' : 'Present'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleEmployeeAttendance(emp, 'ABSENT')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                              isAbsent
                                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-400 hover:text-rose-600'
                            }`}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{language === 'bn' ? 'অনুপস্থিত' : 'Absent'}</span>
                          </button>

                          {rec && (
                            <button
                              type="button"
                              onClick={() => deleteEmployeeAttendance(rec.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title={language === 'bn' ? 'এই দিনের এন্ট্রি মুছুন' : 'Clear attendance mark'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Inline Absence Note Box (shown whenever employee is marked ABSENT) */}
                      {isAbsent && (
                        <div className="mt-3 md:ml-12 p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 flex flex-col sm:flex-row sm:items-center gap-2.5">
                          <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 text-xs font-bold shrink-0">
                            <FileText className="w-3.5 h-3.5" />
                            <span>{language === 'bn' ? 'অনুপস্থিতির নোট:' : 'Absence Note:'}</span>
                          </div>
                          <input
                            type="text"
                            value={draftNote}
                            onChange={e =>
                              setAbsenceNoteDrafts(prev => ({
                                ...prev,
                                [draftKey]: e.target.value,
                              }))
                            }
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveAbsenceNoteForDate(emp, attendanceDate, draftNote);
                              }
                            }}
                            placeholder={
                              language === 'bn'
                                ? 'অনুপস্থিতির কারণ বা নোট লিখুন (যেমন: অসুস্থতা, পারিবারিক জরুরি কাজ, ছুটি)...'
                                : 'Write absence reason / note (e.g. Sick leave, personal work)...'
                            }
                            className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleSaveAbsenceNoteForDate(emp, attendanceDate, draftNote)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                                hasUnsavedNoteChange || !rec?.note
                                  ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                              }`}
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>
                                {hasUnsavedNoteChange || !rec?.note
                                  ? (language === 'bn' ? 'নোট সেভ করুন' : 'Save Note')
                                  : (language === 'bn' ? 'সেভ করা আছে ✓' : 'Saved ✓')}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Panel 2: Month-Wise Attendance & Absence Report */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-slate-50 to-indigo-50/40 dark:from-slate-900 dark:to-indigo-950/20">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                  <span>
                    {language === 'bn'
                      ? `মাসভিত্তিক উপস্থিতি ও অনুপস্থিতি রিপোর্ট (${attendanceReportMonth})`
                      : `Monthly Attendance & Absence Report (${attendanceReportMonth})`}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === 'bn'
                    ? 'যেকোনো মাস সিলেক্ট করলেই ওই মাসে কোন কর্মচারী কত দিন উপস্থিত এবং কত দিন অনুপস্থিত ছিল ও নোটসহ রিপোর্ট দেখাবে।'
                    : 'Select any month to view each employee’s total Present days, Absent days, attendance rate, and absence notes.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-2 bg-white dark:bg-slate-800 border-2 border-indigo-200 dark:border-indigo-800 rounded-xl px-3 py-1.5">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {language === 'bn' ? 'মাস সিলেক্ট করুন:' : 'Select Month:'}
                  </span>
                  <input
                    type="month"
                    value={attendanceReportMonth}
                    onChange={e => setAttendanceReportMonth(e.target.value || currentMonthStr)}
                    className="bg-transparent text-xs font-mono font-bold text-indigo-700 dark:text-indigo-300 focus:outline-none cursor-pointer"
                  />
                </div>

                <label className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showOnlyAbsentInReport}
                    onChange={e => setShowOnlyAbsentInReport(e.target.checked)}
                    className="w-3.5 h-3.5 text-rose-600 rounded"
                  />
                  <span>{language === 'bn' ? 'শুধু অনুপস্থিতরা' : 'Only Absent Staff'}</span>
                </label>

                <button
                  type="button"
                  onClick={handleExportAttendanceReportCSV}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintAttendanceReport}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'রিপোর্ট প্রিন্ট' : 'Print Report'}</span>
                </button>
              </div>
            </div>

            {/* Monthly Summary KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40">
              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">
                  {language === 'bn' ? 'রিপোর্টভুক্ত কর্মচারী' : 'Employees in Report'}
                </div>
                <div className="text-xl font-black font-mono text-slate-900 dark:text-white mt-0.5">
                  {monthlyAttendanceSummary.totalStaff}
                </div>
              </div>

              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-emerald-200 dark:border-emerald-900/50">
                <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">
                  {language === 'bn' ? 'মোট উপস্থিত দিন' : 'Total Present Days'}
                </div>
                <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {monthlyAttendanceSummary.totalPresentDays}{' '}
                  <span className="text-xs font-normal font-sans">{language === 'bn' ? 'দিন' : 'days'}</span>
                </div>
              </div>

              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-rose-200 dark:border-rose-900/50">
                <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 uppercase">
                  {language === 'bn' ? 'মোট অনুপস্থিত দিন' : 'Total Absent Days'}
                </div>
                <div className="text-xl font-black font-mono text-rose-600 dark:text-rose-400 mt-0.5">
                  {monthlyAttendanceSummary.totalAbsentDays}{' '}
                  <span className="text-xs font-normal font-sans">
                    {language === 'bn'
                      ? `দিন (${monthlyAttendanceSummary.employeesWithAbsences} জন)`
                      : `days (${monthlyAttendanceSummary.employeesWithAbsences} staff)`}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-indigo-200 dark:border-indigo-900/50">
                <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase">
                  {language === 'bn' ? 'গড় উপস্থিতির হার' : 'Avg Attendance Rate'}
                </div>
                <div className="text-xl font-black font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
                  {monthlyAttendanceSummary.avgAttendanceRate}%
                </div>
              </div>
            </div>

            {/* Monthly Report Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 text-[11px] uppercase font-bold border-b border-slate-200 dark:border-slate-700">
                    <th className="py-3.5 px-4">{language === 'bn' ? 'কর্মচারী' : 'Employee'}</th>
                    <th className="py-3.5 px-3 text-center">{language === 'bn' ? 'উপস্থিত (দিন)' : 'Present Days'}</th>
                    <th className="py-3.5 px-3 text-center">{language === 'bn' ? 'অনুপস্থিত (দিন)' : 'Absent Days'}</th>
                    <th className="py-3.5 px-3 text-center">{language === 'bn' ? 'মোট রেকর্ড ও হার' : 'Recorded & Rate'}</th>
                    <th className="py-3.5 px-4">{language === 'bn' ? 'অনুপস্থিতির তারিখ ও নোট' : 'Absent Dates & Notes'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {monthlyAttendanceReportRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400">
                        <CalendarCheck className="w-8 h-8 mx-auto mb-2 opacity-40" />
                        <p className="font-semibold text-sm text-slate-600 dark:text-slate-300">
                          {language === 'bn'
                            ? `${attendanceReportMonth} মাসের কোনো উপস্থিতি/অনুপস্থিতি তথ্য পাওয়া যায়নি`
                            : `No attendance records found for ${attendanceReportMonth}`}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    monthlyAttendanceReportRows.map(row => (
                      <tr key={row.emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 align-top">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {row.emp.name}
                            {row.emp.nameBn && <span className="text-slate-500 font-normal ml-1">({row.emp.nameBn})</span>}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="font-mono">{row.emp.employeeCode}</span>
                            <span>•</span>
                            <span>{row.emp.designation}</span>
                            {row.emp.department && (
                              <>
                                <span>•</span>
                                <span>{row.emp.department}</span>
                              </>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            {row.presentDays} {language === 'bn' ? 'দিন' : 'd'}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
                              row.absentDays > 0
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                : 'bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {row.absentDays} {language === 'bn' ? 'দিন' : 'd'}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-center">
                          {row.totalRecorded > 0 ? (
                            <div>
                              <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                                {row.attendanceRate}%
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {row.totalRecorded} {language === 'bn' ? 'দিন রেকর্ড' : 'days'}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {language === 'bn' ? 'রেকর্ড নেই' : 'No marks'}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {row.absentRecords.length === 0 ? (
                            <span className="text-[11px] text-slate-400 italic">
                              {language === 'bn' ? 'এই মাসে অনুপস্থিতি নেই' : 'No absences in this month'}
                            </span>
                          ) : (
                            <div className="space-y-1.5 max-w-md">
                              {row.absentRecords.map(abs => (
                                <div
                                  key={abs.id}
                                  className="flex items-start justify-between gap-2 p-2 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50"
                                >
                                  <div className="min-w-0">
                                    <span className="font-mono font-bold text-[11px] text-rose-700 dark:text-rose-300 mr-2">
                                      {abs.date}
                                    </span>
                                    <span className="text-xs text-slate-700 dark:text-slate-200 break-words">
                                      {abs.note ? abs.note : (
                                        <span className="italic text-slate-400">
                                          {language === 'bn' ? 'নোট লেখা হয়নি' : 'No note written'}
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingAbsenceModal({
                                        employee: row.emp,
                                        date: abs.date,
                                        note: abs.note || '',
                                      })
                                    }
                                    className="p-1 text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-900/50 rounded cursor-pointer shrink-0"
                                    title={language === 'bn' ? 'অনুপস্থিতির নোট লিখুন / এডিট করুন' : 'Edit absence note'}
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SUBTAB 3: ADVANCE SALARY LEDGER                               */}
      {/* ------------------------------------------------------------- */}
      {subTab === 'advance' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 text-[11px] uppercase font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="py-3.5 px-4">{language === 'bn' ? 'ভাউচার নং' : 'Voucher No'}</th>
                  <th className="py-3.5 px-4">{language === 'bn' ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3.5 px-4">{language === 'bn' ? 'কর্মচারী' : 'Employee'}</th>
                  <th className="py-3.5 px-4">{language === 'bn' ? 'প্রদত্ত একাউন্ট' : 'Disbursed From'}</th>
                  <th className="py-3.5 px-4">{language === 'bn' ? 'কারণ / নোট' : 'Reason'}</th>
                  <th className="py-3.5 px-4 text-right">{language === 'bn' ? 'অগ্রিম পরিমাণ' : 'Advance Amount'}</th>
                  <th className="py-3.5 px-4 text-center">{language === 'bn' ? 'সমন্বয় স্থিতি' : 'Deduction Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {advanceSalaries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <DollarSign className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      <p className="font-semibold text-sm">
                        {language === 'bn' ? 'কোনো অগ্রিম বেতন রেকর্ড নেই' : 'No advance salary records'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  advanceSalaries.map(adv => (
                    <tr key={adv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">{adv.voucherNo}</td>
                      <td className="py-3 px-4 text-slate-500 font-mono">{adv.date}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{adv.employeeName}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{adv.walletName}</td>
                      <td className="py-3 px-4 text-slate-500">{adv.reason || '-'}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-amber-600">
                        {formatCurrency(adv.amount)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge status={adv.isDeducted ? 'DEDUCTED' : 'PENDING'} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SUBTAB 4: MONTHLY PAYROLL PROCESSING & DUE SETTLEMENT         */}
      {/* ------------------------------------------------------------- */}
      {subTab === 'payroll' && (
        <div className="space-y-6">
          {/* Top Month Selector & Bulk Action Bar */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-xs flex-wrap">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'পে-রোল মাস:' : 'Payroll Month:'}
                </label>
                <input
                  type="month"
                  value={payrollMonth}
                  onChange={e => setPayrollMonth(e.target.value)}
                  className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-mono font-bold text-xs"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'পরিশোধের ওয়ালেট:' : 'Pay From Wallet:'}
                </label>
                <select
                  value={payrollWalletId}
                  onChange={e => setPayrollWalletId(e.target.value)}
                  className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-xs cursor-pointer"
                >
                  {wallets.map(w => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatCurrency(w.balance)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {monthlyTotals.totalRemainingDue > 0 ? (
                <button
                  type="button"
                  onClick={handleProcessBulkPayroll}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {language === 'bn'
                      ? `${payrollMonth} মাসের সকল বকেয়া বেতন একবারে দিন (৳${monthlyTotals.totalRemainingDue.toLocaleString()})`
                      : `Disburse All Pending Due for ${payrollMonth} (৳${monthlyTotals.totalRemainingDue.toLocaleString()})`}
                  </span>
                </button>
              ) : (
                <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>
                    {language === 'bn'
                      ? `${payrollMonth} মাসের সকল কর্মরত কর্মচারীর বেতন সম্পূর্ণ পরিশোধিত ✓`
                      : `All active staff salaries for ${payrollMonth} are 100% paid ✓`}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 4 Summary Stats Cards for Selected Month */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase">
                {language === 'bn' ? 'মাসিক মোট নিট প্রদেয়' : 'Total Net Payable'}
              </div>
              <div className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                {formatCurrency(monthlyTotals.totalPayable)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {language === 'bn' ? `${monthlyTotals.totalStaff} জন কর্মরত স্টাফ` : `${monthlyTotals.totalStaff} active staff`}
              </div>
            </div>

            <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">
                {language === 'bn' ? 'ইতোমধ্যে পরিশোধিত' : 'Paid So Far'}
              </div>
              <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                {formatCurrency(monthlyTotals.totalPaid)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {language === 'bn' ? `${monthlyTotals.fullyPaidCount} জনের পূর্ণ বেতন পরিশোধিত` : `${monthlyTotals.fullyPaidCount} fully paid`}
              </div>
            </div>

            <div className={`p-4 bg-white dark:bg-slate-900 rounded-xl border ${monthlyTotals.totalRemainingDue > 0 ? 'border-rose-200 dark:border-rose-900/50 bg-rose-50/20' : 'border-slate-200 dark:border-slate-800'} shadow-xs`}>
              <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 uppercase">
                {language === 'bn' ? 'অবশিষ্ট বকেয়া বেতন' : 'Remaining Due Salary'}
              </div>
              <div className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1">
                {formatCurrency(monthlyTotals.totalRemainingDue)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {language === 'bn'
                  ? `${monthlyTotals.partialCount + monthlyTotals.unpaidCount} জনের বেতন বাকি আছে`
                  : `${monthlyTotals.partialCount + monthlyTotals.unpaidCount} employees with pending due`}
              </div>
            </div>

            <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 uppercase">
                {language === 'bn' ? 'বেতন পরিশোধের অগ্রগতি' : 'Payment Status'}
              </div>
              <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
                {monthlyTotals.fullyPaidCount}/{monthlyTotals.totalStaff}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({monthlyTotals.totalStaff > 0 ? Math.round((monthlyTotals.fullyPaidCount / monthlyTotals.totalStaff) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-2">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all"
                  style={{
                    width: `${monthlyTotals.totalStaff > 0 ? (monthlyTotals.fullyPaidCount / monthlyTotals.totalStaff) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Business Rule Notice Banner */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div className="text-slate-600 dark:text-slate-300">
              <span className="font-bold text-slate-800 dark:text-slate-100">
                {language === 'bn' ? 'এইচআর ও পেরোল নীতিমালা:' : 'Payroll Policy:'}
              </span>{' '}
              {language === 'bn'
                ? 'এক মাসের বেতন একবার দেওয়া যাবে, ২য় বার দেওয়া যাবে না। তবে বেতন বাকী থাকলে বাকী টাকা ২য় কিস্তিতে পরিশোধ করা যাবে।'
                : 'A month\'s salary is paid once. If any balance remains due, only the remaining amount can be paid in a second installment.'}
            </div>
          </div>

          {/* 1. Monthly Staff Payroll Breakdown & Per-Employee Action Sheet */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>{language === 'bn' ? `${payrollMonth} মাসের স্টাফ বেতন ও বকেয়া শিট` : `Staff Payroll & Due Sheet (${payrollMonth})`}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === 'bn'
                    ? 'প্রতিটি কর্মচারীর নির্ধারিত বেতন, অগ্রিম কর্তন, পরিশোধিত ও অবশিষ্ট বকেয়া'
                    : 'Gross earnings, advance deductions, disbursed amount, and remaining due per staff'}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 text-[11px] uppercase font-bold border-b border-slate-200 dark:border-slate-700">
                    <th className="py-3 px-3.5">Employee</th>
                    <th className="py-3 px-3 text-right">Gross Pay</th>
                    <th className="py-3 px-3 text-right">Adv. Deduct</th>
                    <th className="py-3 px-3 text-right font-semibold text-slate-700 dark:text-slate-200">Net Payable</th>
                    <th className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400">Paid So Far</th>
                    <th className="py-3 px-3 text-right text-rose-600 dark:text-rose-400">Remaining Due</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {monthlyStaffPayroll.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                        <p className="font-semibold text-sm">
                          {language === 'bn' ? 'কোনো সক্রিয় কর্মচারী পাওয়া যায়নি' : 'No active employees found'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    monthlyStaffPayroll.map(item => (
                      <tr key={item.emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-3.5">
                          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span>{item.emp.name}</span>
                            {item.emp.nameBn && (
                              <span className="text-slate-400 text-[11px]">({item.emp.nameBn})</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="font-mono">{item.emp.employeeCode}</span>
                            <span>•</span>
                            <span>{item.emp.designation}</span>
                            {item.emp.department && (
                              <>
                                <span>•</span>
                                <span>{item.emp.department}</span>
                              </>
                            )}
                            {(() => {
                              const attStat = payrollMonthAttendanceMap.get(item.emp.id);
                              if (!attStat) return null;
                              return (
                                <>
                                  <span>•</span>
                                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
                                    {language === 'bn'
                                      ? `উপস্থিত: ${attStat.present} | অনুপস্থিত: ${attStat.absent}`
                                      : `P: ${attStat.present} | A: ${attStat.absent}`}
                                  </span>
                                </>
                              );
                            })()}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-medium text-slate-700 dark:text-slate-300">
                          {formatCurrency(item.grossPay)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-amber-600">
                          {item.advanceDeduct > 0 ? `-${formatCurrency(item.advanceDeduct)}` : '৳০'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(item.totalPayable)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-600">
                          {formatCurrency(item.alreadyPaid)}
                          {item.installmentCount > 1 && (
                            <span className="block text-[10px] font-normal text-slate-400">
                              ({item.installmentCount}টি কিস্তিতে)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold">
                          {item.remainingDue > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400">
                              {formatCurrency(item.remainingDue)}
                            </span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400">৳০</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {item.status === 'PAID' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              {language === 'bn' ? 'পরিশোধিত ✓' : 'PAID ✓'}
                            </span>
                          ) : item.status === 'PARTIAL' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              {language === 'bn' ? 'আংশিক বাকি' : 'PARTIAL DUE'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                              {language === 'bn' ? 'অপরিশোধিত' : 'UNPAID'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-right">
                          {item.remainingDue > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleOpenPaySalaryModal(item)}
                              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>
                                {item.alreadyPaid > 0
                                  ? (language === 'bn' ? `বাকি দিন (৳${item.remainingDue.toLocaleString()})` : `Pay Due (৳${item.remainingDue.toLocaleString()})`)
                                  : (language === 'bn' ? `বেতন দিন (৳${item.remainingDue.toLocaleString()})` : `Pay Salary (৳${item.remainingDue.toLocaleString()})`)}
                              </span>
                            </button>
                          ) : (
                            <div
                              title={language === 'bn' ? 'এই মাসের বেতন একবার সম্পূর্ণ পরিশোধ করা হয়েছে। ২য় বার দেওয়া যাবে না।' : 'Full salary for this month already paid.'}
                              className="px-3 py-1 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-not-allowed select-none"
                            >
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>{language === 'bn' ? 'সম্পূর্ণ পরিশোধিত' : 'Paid in Full'}</span>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. Disbursed Payroll History & Payslips */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                  {language === 'bn' ? 'বিতরণকৃত বেতন ভাউচার হিস্ট্রি ও পে-স্লিপ' : 'Disbursed Payroll Vouchers & Payslips'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === 'bn'
                    ? 'প্রদত্ত বেতনের ভাউচার নম্বর, কিস্তি ও মানি স্লিপ প্রিন্ট'
                    : 'Track salary voucher payments, partial installments and print salary slips'}
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 text-[11px] uppercase font-bold border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2.5 px-3">Voucher</th>
                    <th className="py-2.5 px-3">Month / Date</th>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3 text-right">Net Payable</th>
                    <th className="py-2.5 px-3 text-right text-emerald-600">Disbursed (Paid)</th>
                    <th className="py-2.5 px-3 text-right text-rose-600">Remaining Due</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Paid From</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Payslip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payrollHistory.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 opacity-40" />
                        <p className="font-semibold text-sm">
                          {language === 'bn' ? 'কোনো পে-রোল হিস্ট্রি নেই' : 'No payroll history records'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    payrollHistory.map(entry => (
                      <tr key={entry.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{entry.voucherNo}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold text-slate-900 dark:text-white">{entry.payrollMonth}</div>
                          <div className="text-[11px] text-slate-400">{entry.paymentDate || entry.createdAt.split(' ')[0]}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{entry.employeeName}</div>
                          <div className="text-[11px] text-slate-400">{entry.designation}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {formatCurrency(entry.payableAmount ?? entry.grossPay - entry.advanceDeduction)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                          {formatCurrency(entry.paidAmount ?? entry.netPay)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          {(entry.dueAmount ?? 0) > 0 ? (
                            <span className="text-rose-600">{formatCurrency(entry.dueAmount || 0)}</span>
                          ) : (
                            <span className="text-slate-400">৳০</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[11px] font-medium text-slate-700 dark:text-slate-300">
                            {entry.paymentType === 'DUE_PAYMENT'
                              ? (language === 'bn' ? `${entry.installmentNo || 2}য় কিস্তি (বকেয়া)` : `Installment #${entry.installmentNo || 2} (Due)`)
                              : entry.paymentType === 'PARTIAL'
                              ? (language === 'bn' ? `${entry.installmentNo || 1}ম কিস্তি (আংশিক)` : `Installment #${entry.installmentNo || 1} (Partial)`)
                              : (language === 'bn' ? 'পূর্ণ বেতন' : 'Full Salary')}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">{entry.walletName}</td>
                        <td className="py-2.5 px-3 text-center"><Badge status={entry.status} /></td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handlePrintPayslip(entry)}
                            className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg cursor-pointer transition-colors"
                            title="Print Payslip"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: ADD / EDIT EMPLOYEE                                  */}
      {/* ------------------------------------------------------------- */}
      {isEmployeeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
              <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <span>{editingEmployee ? (language === 'bn' ? 'কর্মচারীর তথ্য সংশোধন' : 'Edit Employee Profile') : (language === 'bn' ? 'নতুন কর্মচারী যোগ করুন' : 'Add New Employee')}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsEmployeeModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEmployee} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'পূর্ণ নাম (English) *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Md. Hasan Ali"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-medium"
                    required
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'বাংলা নাম' : 'Name in Bangla'}
                  </label>
                  <input
                    type="text"
                    value={nameBn}
                    onChange={e => setNameBn(e.target.value)}
                    placeholder="যেমন: মোঃ হাসান আলী"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'মোবাইল নম্বর *' : 'Phone Number *'}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="017XX-XXXXXX"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="hasan@example.com"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'পদবি (Designation)' : 'Designation'}
                  </label>
                  <input
                    type="text"
                    value={designation}
                    onChange={e => setDesignation(e.target.value)}
                    placeholder="e.g. Sales Executive"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'বিভাগ (Department)' : 'Department'}
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={e => setDepartment(e.target.value)}
                    placeholder="e.g. Sales / Store"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'যোগদানের তারিখ' : 'Joining Date'}
                  </label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={e => setJoiningDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                  {language === 'bn' ? 'বেতন কাঠামো (Salary Structure ৳)' : 'Salary & Compensation Structure (BDT)'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">
                      {language === 'bn' ? 'মূল বেতন *' : 'Basic Pay *'}
                    </label>
                    <input
                      type="number"
                      value={baseSalary}
                      onChange={e => setBaseSalary(e.target.value)}
                      placeholder="15000"
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg font-mono font-bold text-slate-900 dark:text-white text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">
                      {language === 'bn' ? 'বাড়ি ভাড়া' : 'House Rent'}
                    </label>
                    <input
                      type="number"
                      value={houseRentAllowance}
                      onChange={e => setHouseRentAllowance(e.target.value)}
                      placeholder="0"
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg font-mono text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">
                      {language === 'bn' ? 'চিকিৎসা ভাতা' : 'Medical'}
                    </label>
                    <input
                      type="number"
                      value={medicalAllowance}
                      onChange={e => setMedicalAllowance(e.target.value)}
                      placeholder="0"
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg font-mono text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">
                      {language === 'bn' ? 'যাতায়াত' : 'Conveyance'}
                    </label>
                    <input
                      type="number"
                      value={conveyanceAllowance}
                      onChange={e => setConveyanceAllowance(e.target.value)}
                      placeholder="0"
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg font-mono text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'জাতীয় পরিচয়পত্র (NID)' : 'National ID (NID)'}
                  </label>
                  <input
                    type="text"
                    value={nid}
                    onChange={e => setNid(e.target.value)}
                    placeholder="e.g. 199026925..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'ব্যাংক হিসাব / বিকাশ' : 'Bank A/C / bKash'}
                  </label>
                  <input
                    type="text"
                    value={bankAccount}
                    onChange={e => setBankAccount(e.target.value)}
                    placeholder="e.g. IBBL A/C 2050..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEmployeeModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer font-medium"
                >
                  {language === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {language === 'bn' ? 'সংরক্ষণ করুন' : 'Save Staff Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: RESIGNATION & FINAL CLEARANCE MODAL                  */}
      {/* ------------------------------------------------------------- */}
      {isResignModalOpen && resigningEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-rose-200 dark:border-rose-950/80 overflow-hidden my-8">
            <div className="flex items-center justify-between px-5 py-4 border-b border-rose-100 dark:border-rose-950/60 bg-rose-50/70 dark:bg-rose-950/30">
              <h3 className="font-bold text-rose-950 dark:text-rose-200 text-base flex items-center gap-2">
                <UserX className="w-5 h-5 text-rose-600" />
                <span>{language === 'bn' ? 'কর্মচারী পদত্যাগ / রিজাইন ফর্ম' : 'Employee Resignation & Clearance'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsResignModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmResignation} className="p-5 space-y-4 text-xs">
              {/* Employee Summary Card */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white text-sm">{resigningEmp.name}</div>
                  <div className="text-slate-400 text-[11px]">{resigningEmp.designation} • {resigningEmp.department}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-slate-500">{resigningEmp.employeeCode}</div>
                  <div className="text-[10px] text-blue-600">
                    {language === 'bn' ? 'যোগদান:' : 'Joined:'} {resigningEmp.joiningDate}
                  </div>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'পদত্যাগের তারিখ (Resignation Date) *' : 'Resignation Date *'}
                </label>
                <input
                  type="date"
                  value={resignedDate}
                  onChange={e => setResignedDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-mono"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'পদত্যাগের কারণ (Reason for Leaving) *' : 'Reason for Leaving *'}
                </label>
                <select
                  value={resignationReason}
                  onChange={e => setResignationReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="Personal Reason">{language === 'bn' ? 'ব্যক্তিগত কারণ (Personal Reason)' : 'Personal Reason'}</option>
                  <option value="Better Opportunity">{language === 'bn' ? 'উন্নত কর্মসংস্থান (Better Opportunity)' : 'Better Opportunity'}</option>
                  <option value="Family Matter">{language === 'bn' ? 'পারিবারিক সমস্যা (Family Matter)' : 'Family Matter'}</option>
                  <option value="Health / Medical">{language === 'bn' ? 'অসুস্থতা / স্বাস্থ্যগত কারণ (Health / Medical)' : 'Health / Medical'}</option>
                  <option value="Relocation / Abroad">{language === 'bn' ? 'স্থানান্তর / বিদেশ গমন (Relocation / Abroad)' : 'Relocation / Abroad'}</option>
                  <option value="Contract Expiry">{language === 'bn' ? 'চুক্তির মেয়াদ শেষ (Contract Expiry)' : 'Contract Expiry'}</option>
                  <option value="Other">{language === 'bn' ? 'অন্যান্য কারণ (Other Reason)' : 'Other Reason'}</option>
                </select>
              </div>

              {(resignationReason === 'Other' || resignationReason === 'অন্যান্য কারণ (Other Reason)') && (
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'অন্যান্য কারণের বিবরণ' : 'Specify Other Reason'}
                  </label>
                  <input
                    type="text"
                    value={customReason}
                    onChange={e => setCustomReason(e.target.value)}
                    placeholder={language === 'bn' ? 'কারণ লিখুন...' : 'Write reason...'}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'ছাড়পত্র ও মালামাল হ্যান্ডওভার নোট' : 'Clearance & Handover Notes'}
                </label>
                <textarea
                  value={settlementNotes}
                  onChange={e => setSettlementNotes(e.target.value)}
                  rows={2}
                  placeholder={language === 'bn' ? 'যেমন: দোকানের চাবি, হিসাবের খাতা ও যাবতীয় সরঞ্জাম বুঝিয়ে নেওয়া হয়েছে।' : 'e.g. All keys, equipment and books received back.'}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              {/* Final Settlement Payment Section */}
              <div className="p-3.5 bg-rose-50/50 dark:bg-rose-950/20 rounded-xl border border-rose-200 dark:border-rose-900/50 space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-800 dark:text-slate-200 text-xs">
                  <input
                    type="checkbox"
                    checked={finalSettlementPaid}
                    onChange={e => setFinalSettlementPaid(e.target.checked)}
                    className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                  />
                  <span>{language === 'bn' ? 'চূড়ান্ত পাওনা / নিষ্পত্তি টাকা একাউন্ট থেকে প্রদান করুন' : 'Disburse Final Settlement from Account'}</span>
                </label>

                {finalSettlementPaid && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">
                        {language === 'bn' ? 'টাকার পরিমাণ (৳)' : 'Settlement Amount (BDT)'}
                      </label>
                      <input
                        type="number"
                        value={finalSettlementAmount}
                        onChange={e => setFinalSettlementAmount(e.target.value)}
                        placeholder="0"
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg font-mono font-bold text-slate-900 dark:text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">
                        {language === 'bn' ? 'পরিশোধের ওয়ালেট' : 'Pay From Wallet'}
                      </label>
                      <select
                        value={settlementWalletId}
                        onChange={e => setSettlementWalletId(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white text-xs cursor-pointer"
                      >
                        {wallets.map(w => (
                          <option key={w.id} value={w.id}>
                            {w.name} ({formatCurrency(w.balance)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsResignModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer font-medium"
                >
                  {language === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {language === 'bn' ? 'রিজাইন নিশ্চিত করুন' : 'Confirm Resignation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 3: DISBURSE ADVANCE SALARY MODAL                        */}
      {/* ------------------------------------------------------------- */}
      {isAdvanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-amber-50/60 dark:bg-amber-950/30">
              <h3 className="font-bold text-amber-950 dark:text-amber-200 text-base flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-amber-600" />
                <span>{language === 'bn' ? 'অগ্রিম বেতন প্রদান ভাউচার' : 'Advance Salary Disbursement'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAdvanceModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdvance} className="p-5 space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'কর্মচারী নির্বাচন করুন *' : 'Select Employee *'}
                </label>
                <select
                  value={selectedEmpId}
                  onChange={e => setSelectedEmpId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white cursor-pointer"
                  required
                >
                  <option value="">{language === 'bn' ? '-- কর্মচারী নির্বাচন করুন --' : '-- Choose staff --'}</option>
                  {activeEmployees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.designation}) - Code: {emp.employeeCode}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'অগ্রিম টাকার পরিমাণ (৳) *' : 'Advance Amount (BDT) *'}
                </label>
                <input
                  type="number"
                  value={advanceAmount}
                  onChange={e => setAdvanceAmount(e.target.value)}
                  placeholder="e.g. 5000"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-mono font-bold text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'পরিশোধের ওয়ালেট / একাউন্ট' : 'Disburse From Wallet'}
                </label>
                <select
                  value={advanceWalletId}
                  onChange={e => setAdvanceWalletId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white cursor-pointer"
                >
                  {wallets.map(w => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatCurrency(w.balance)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'কারণ / নোট' : 'Reason / Note'}
                </label>
                <input
                  type="text"
                  value={advanceReason}
                  onChange={e => setAdvanceReason(e.target.value)}
                  placeholder={language === 'bn' ? 'যেমন: জরুরি পারিবারিক প্রয়োজন' : 'e.g. Medical emergency advance'}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAdvanceModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer font-medium"
                >
                  {language === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {language === 'bn' ? 'অগ্রিম প্রদান করুন' : 'Disburse Advance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 4: PAY SALARY / SETTLE REMAINING DUE MODAL               */}
      {/* ------------------------------------------------------------- */}
      {isPaySalaryModalOpen && payingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-blue-50/60 dark:bg-blue-950/30">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-blue-600" />
                  <span>
                    {payModalAlreadyPaid > 0
                      ? (language === 'bn' ? 'বকেয়া বেতন পরিশোধ ভাউচার (২য় কিস্তি)' : 'Settle Remaining Due Salary')
                      : (language === 'bn' ? 'মাসিক বেতন প্রদান ভাউচার' : 'Monthly Salary Payment Voucher')}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{payingEmp.name}</span> ({payingEmp.designation}) • {payModalMonth}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsPaySalaryModalOpen(false);
                  setPayingEmp(null);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPaySalary} className="p-5 space-y-4 text-xs">
              {/* Calculation Summary Card */}
              <div className="bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                  <div>
                    <span>{language === 'bn' ? 'গ্রস বেতন (Gross):' : 'Gross Salary:'}</span>{' '}
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatCurrency(payModalGross)}
                    </span>
                  </div>
                  {payModalAdvanceDeduct > 0 && (
                    <div className="text-amber-600">
                      <span>{language === 'bn' ? 'অগ্রিম কর্তন:' : 'Adv. Deduct:'}</span>{' '}
                      <span className="font-mono font-bold">-{formatCurrency(payModalAdvanceDeduct)}</span>
                    </div>
                  )}
                  <div>
                    <span>{language === 'bn' ? 'মোট নিট প্রদেয়:' : 'Net Payable:'}</span>{' '}
                    <span className="font-mono font-bold text-blue-600">
                      {formatCurrency(payModalTotalPayable)}
                    </span>
                  </div>
                  <div>
                    <span>{language === 'bn' ? 'ইতোমধ্যে প্রদত্ত:' : 'Paid So Far:'}</span>{' '}
                    <span className="font-mono font-bold text-emerald-600">
                      {formatCurrency(payModalAlreadyPaid)}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    {language === 'bn' ? 'বর্তমান অবশিষ্ট বকেয়া (Remaining Due):' : 'Current Remaining Due:'}
                  </span>
                  <span className="font-mono font-bold text-base text-rose-600 dark:text-rose-400">
                    {formatCurrency(payModalRemainingDue)}
                  </span>
                </div>
              </div>

              {/* Payment Mode Selection */}
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  {language === 'bn' ? 'পরিশোধের ধরন:' : 'Payment Option:'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPayMode('FULL_DUE');
                      setPayAmountInput(payModalRemainingDue.toString());
                    }}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      payMode === 'FULL_DUE'
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-bold text-[11px]">
                      {language === 'bn' ? 'সম্পূর্ণ বকেয়া পরিশোধ' : 'Pay Full Due'}
                    </div>
                    <div className="font-mono text-xs font-bold text-blue-600 mt-0.5">
                      {formatCurrency(payModalRemainingDue)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPayMode('PARTIAL');
                    }}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      payMode === 'PARTIAL'
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-bold text-[11px]">
                      {language === 'bn' ? 'আংশিক বেতন প্রদান' : 'Partial / Custom'}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {language === 'bn' ? 'বাকি অংশ পরে দেওয়া যাবে' : 'Pay part now, rest later'}
                    </div>
                  </button>
                </div>
              </div>

              {/* Amount Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'bn' ? 'প্রদেয় টাকার পরিমাণ (৳) *' : 'Payment Amount (BDT) *'}
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {language === 'bn' ? `সর্বোচ্চ প্রদেয়: ৳${payModalRemainingDue.toLocaleString()}` : `Max: ৳${payModalRemainingDue.toLocaleString()}`}
                  </span>
                </div>
                <input
                  type="number"
                  value={payAmountInput}
                  onChange={e => setPayAmountInput(e.target.value)}
                  max={payModalRemainingDue}
                  min={1}
                  placeholder={`e.g. ${payModalRemainingDue}`}
                  className={`w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg font-mono font-bold text-slate-900 dark:text-white text-sm ${
                    parseFloat(payAmountInput) > payModalRemainingDue
                      ? 'border-rose-500 ring-1 ring-rose-500 text-rose-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                  required
                />
                {parseFloat(payAmountInput) > payModalRemainingDue && (
                  <p className="text-[11px] text-rose-600 mt-1 font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>
                      {language === 'bn'
                        ? `প্রদেয় টাকা অবশিষ্ট বকেয়ার (৳${payModalRemainingDue.toLocaleString()}) চেয়ে বেশি হতে পারে না!`
                        : `Amount cannot exceed remaining due of ৳${payModalRemainingDue.toLocaleString()}!`}
                    </span>
                  </p>
                )}
              </div>

              {/* Wallet & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'পরিশোধের ওয়ালেট' : 'Pay From Wallet'}
                  </label>
                  <select
                    value={payWalletId}
                    onChange={e => setPayWalletId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white cursor-pointer"
                  >
                    {wallets.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatCurrency(w.balance)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {language === 'bn' ? 'পরিশোধের তারিখ' : 'Payment Date'}
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={e => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              {/* Remarks / Notes */}
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'মন্তব্য / বিবরণ' : 'Notes / Remarks'}
                </label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={e => setPayNotes(e.target.value)}
                  placeholder={
                    payModalAlreadyPaid > 0
                      ? (language === 'bn' ? 'যেমন: ২য় কিস্তি বকেয়া বেতন পরিশোধ' : 'e.g. 2nd installment due settlement')
                      : (language === 'bn' ? 'যেমন: নিয়মিত মাসিক বেতন' : 'e.g. Regular monthly salary')
                  }
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsPaySalaryModalOpen(false);
                    setPayingEmp(null);
                  }}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer font-medium"
                >
                  {language === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={
                    !payAmountInput ||
                    parseFloat(payAmountInput) <= 0 ||
                    parseFloat(payAmountInput) > payModalRemainingDue
                  }
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {language === 'bn' ? 'বেতন প্রদান নিশ্চিত করুন' : 'Confirm Salary Payment'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: EDIT ABSENCE NOTE FROM MONTHLY REPORT                  */}
      {/* ------------------------------------------------------------- */}
      {editingAbsenceModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-rose-50/70 dark:bg-rose-950/30">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-rose-600" />
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                    {language === 'bn' ? 'অনুপস্থিতির নোট লিখুন / আপডেট করুন' : 'Edit Absence Note'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {editingAbsenceModal.employee.name} • <span className="font-mono">{editingAbsenceModal.date}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingAbsenceModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={e => {
                e.preventDefault();
                handleSaveAbsenceNoteForDate(
                  editingAbsenceModal.employee,
                  editingAbsenceModal.date,
                  editingAbsenceModal.note
                );
                const draftKey = `${editingAbsenceModal.date}_${editingAbsenceModal.employee.id}`;
                setAbsenceNoteDrafts(prev => ({
                  ...prev,
                  [draftKey]: editingAbsenceModal.note,
                }));
                setEditingAbsenceModal(null);
              }}
              className="p-5 space-y-4 text-xs"
            >
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  {language === 'bn' ? 'অনুপস্থিতির কারণ / বিস্তারিত নোট' : 'Reason / Note for Absence'}
                </label>
                <textarea
                  rows={3}
                  autoFocus
                  value={editingAbsenceModal.note}
                  onChange={e =>
                    setEditingAbsenceModal(prev => (prev ? { ...prev, note: e.target.value } : null))
                  }
                  placeholder={
                    language === 'bn'
                      ? 'উদাহরণ: অসুস্থতার কারণে অনুপস্থিত, ফোন করে জানিয়েছেন...'
                      : 'e.g. Sick leave, informed via phone...'
                  }
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingAbsenceModal(null)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer font-medium"
                >
                  {language === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'নোট সেভ করুন' : 'Save Note'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
