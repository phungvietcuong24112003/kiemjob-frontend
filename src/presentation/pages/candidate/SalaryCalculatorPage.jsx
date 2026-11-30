import React, { useState } from 'react';
import { Link } from 'react-router-dom';

export default function SalaryCalculatorPage() {
  const [grossSalary, setGrossSalary] = useState(30000000);
  const [dependents, setDependents] = useState(0);

  const insurance = grossSalary * 0.105; // BHXH, BHYT, BHTN ~ 10.5%
  const taxableIncome = Math.max(0, grossSalary - insurance - 11000000 - dependents * 4400000);

  let tax = 0;
  if (taxableIncome > 0) {
    if (taxableIncome <= 5000000) tax = taxableIncome * 0.05;
    else if (taxableIncome <= 10000000) tax = taxableIncome * 0.1 - 250000;
    else if (taxableIncome <= 18000000) tax = taxableIncome * 0.15 - 750000;
    else if (taxableIncome <= 32000000) tax = taxableIncome * 0.2 - 1650000;
    else if (taxableIncome <= 52000000) tax = taxableIncome * 0.25 - 3250000;
    else if (taxableIncome <= 80000000) tax = taxableIncome * 0.3 - 5850000;
    else tax = taxableIncome * 0.35 - 9850000;
  }

  const netSalary = Math.max(0, Math.round(grossSalary - insurance - tax));

  return (
    <div className="w-full bg-[#faf8ff] min-h-screen pb-16">
      <div className="bg-gradient-to-r from-[#005c55] to-[#007952] text-white py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9cf2e8]">
              KiemJob Tools
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Công Cụ Tính Lương Gross → Net
            </h1>
            <p className="text-white/80 text-sm">
              Ước tính nhanh thu nhập thực nhận sau bảo hiểm (10.5%) và thuế TNCN lũy tiến.
            </p>
          </div>
          <Link
            to="/statistics"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-xl text-[13px] font-bold transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">analytics</span>
            Xem Thống kê thị trường
          </Link>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 -mt-5">
        <div className="bg-white rounded-2xl border border-[#eaedff] p-6 shadow-xs space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#3e4947] uppercase mb-1.5">
                Lương Gross (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                step={500000}
                value={grossSalary}
                onChange={(e) => setGrossSalary(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 border border-[#eaedff] rounded-xl text-sm font-semibold text-[#131b2e] bg-[#faf8ff] focus:outline-none focus:border-[#005c55]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3e4947] uppercase mb-1.5">
                Số người phụ thuộc
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={dependents}
                onChange={(e) => setDependents(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 border border-[#eaedff] rounded-xl text-sm font-semibold text-[#131b2e] bg-[#faf8ff] focus:outline-none focus:border-[#005c55]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2 border-t border-[#f2f3ff]">
            <div className="p-4 rounded-xl bg-[#faf8ff] border border-[#eaedff]">
              <div className="text-xs text-[#6e7977] font-semibold">Bảo hiểm (10.5%)</div>
              <div className="text-lg font-bold text-[#131b2e] mt-1">
                {Math.round(insurance).toLocaleString('vi-VN')} ₫
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#faf8ff] border border-[#eaedff]">
              <div className="text-xs text-[#6e7977] font-semibold">Thuế TNCN dự kiến</div>
              <div className="text-lg font-bold text-[#ba1a1a] mt-1">
                {Math.round(tax).toLocaleString('vi-VN')} ₫
              </div>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs text-emerald-800 font-semibold">Lương Net thực nhận</div>
              <div className="text-xl font-extrabold text-[#005c55] mt-1">
                {netSalary.toLocaleString('vi-VN')} ₫
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
