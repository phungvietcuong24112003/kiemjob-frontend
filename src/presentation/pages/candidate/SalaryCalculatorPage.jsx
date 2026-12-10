import React, { useState } from 'react';
import { Link } from 'react-router-dom';

export default function SalaryCalculatorPage() {
  const [grossSalary, setGrossSalary] = useState(30000000);
  const [dependents, setDependents] = useState(0);

  const bhxh = grossSalary * 0.08; // BHXH 8%
  const bhyt = grossSalary * 0.015; // BHYT 1.5%
  const bhtn = grossSalary * 0.01; // BHTN 1%
  const insurance = bhxh + bhyt + bhtn; // Tổng 10.5%

  const preTaxIncome = Math.max(0, grossSalary - insurance);
  const personalDeduction = 11000000;
  const dependentDeduction = dependents * 4400000;
  const totalDeduction = personalDeduction + dependentDeduction;
  const taxableIncome = Math.max(0, preTaxIncome - totalDeduction);

  const taxBrackets = [
    { label: 'Bậc 1: Đến 5 triệu', min: 0, max: 5000000, rate: 0.05 },
    { label: 'Bậc 2: Trên 5 - 10 triệu', min: 5000000, max: 10000000, rate: 0.1 },
    { label: 'Bậc 3: Trên 10 - 18 triệu', min: 10000000, max: 18000000, rate: 0.15 },
    { label: 'Bậc 4: Trên 18 - 32 triệu', min: 18000000, max: 32000000, rate: 0.2 },
    { label: 'Bậc 5: Trên 32 - 52 triệu', min: 32000000, max: 52000000, rate: 0.25 },
    { label: 'Bậc 6: Trên 52 - 80 triệu', min: 52000000, max: 80000000, rate: 0.3 },
    { label: 'Bậc 7: Trên 80 triệu', min: 80000000, max: Infinity, rate: 0.35 },
  ].map((b) => {
    const taxablePart = Math.max(0, Math.min(taxableIncome, b.max) - b.min);
    return {
      ...b,
      taxablePart,
      taxAmount: taxablePart * b.rate,
    };
  });

  const tax = taxBrackets.reduce((sum, b) => sum + b.taxAmount, 0);
  const netSalary = Math.max(0, Math.round(grossSalary - insurance - tax));
  const formatVnd = (val) => `${Math.round(val).toLocaleString('vi-VN')} ₫`;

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
                {formatVnd(insurance)}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#faf8ff] border border-[#eaedff]">
              <div className="text-xs text-[#6e7977] font-semibold">Thuế TNCN dự kiến</div>
              <div className="text-lg font-bold text-[#ba1a1a] mt-1">
                {formatVnd(tax)}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs text-emerald-800 font-semibold">Lương Net thực nhận</div>
              <div className="text-xl font-extrabold text-[#005c55] mt-1">
                {formatVnd(netSalary)}
              </div>
            </div>
          </div>
        </div>

        {/* Giới thiệu khái niệm Lương Gross & Lương Net */}
        <div className="mt-6 bg-white rounded-2xl border border-[#eaedff] p-6 shadow-xs space-y-3">
          <h2 className="text-base sm:text-lg font-extrabold text-[#131b2e] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#005c55]">help_outline</span>
            <span>Lương Gross và Lương Net là gì?</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm text-[#3e4947] leading-relaxed">
            <div className="p-4 rounded-xl bg-[#faf8ff] border border-[#eaedff]">
              <h3 className="font-bold text-[#131b2e] mb-1">1. Lương Gross (Tổng thu nhập)</h3>
              <p>
                Là tổng mức lương bạn thỏa thuận trên hợp đồng lao động <strong>trước khi</strong> trừ các khoản bảo hiểm bắt buộc (BHXH, BHYT, BHTN) và thuế Thu nhập cá nhân (TNCN).
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#e6f7f5]/50 border border-[#80d5cb]/50">
              <h3 className="font-bold text-[#005c55] mb-1">2. Lương Net (Lương thực nhận)</h3>
              <p>
                Là số tiền thực tế bạn <strong>nhận về tay</strong> mỗi tháng sau khi công ty đã khấu trừ đầy đủ bảo hiểm và thuế TNCN thay cho bạn.
              </p>
            </div>
          </div>
          <p className="text-xs text-[#6e7977]">
            <strong>Công thức tổng quát:</strong>{' '}
            <code className="px-2 py-0.5 rounded bg-[#f2f3ff] text-[#005c55] font-semibold">
              Lương Net = Lương Gross − Bảo hiểm (10.5%) − Thuế TNCN
            </code>
          </p>
        </div>

        {/* Bảng diễn giải chi tiết từng bước tính toán */}
        <div className="mt-6 bg-white rounded-2xl border border-[#eaedff] p-6 shadow-xs space-y-5">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#131b2e] flex items-center gap-2">
              <span className="material-symbols-outlined text-[#005c55]">calculate</span>
              <span>Diễn giải chi tiết cách tính toán</span>
            </h2>
            <p className="text-xs text-[#6e7977] mt-0.5">
              Các con số bên dưới được tính tự động dựa trên mức lương Gross{' '}
              <strong>{formatVnd(grossSalary)}</strong> và <strong>{dependents}</strong> người phụ thuộc.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#eaedff] text-[#6e7977] text-[11px] uppercase">
                  <th className="py-2.5 pr-4">Khoản mục</th>
                  <th className="py-2.5 pr-4">Cách tính</th>
                  <th className="py-2.5 text-right">Số tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f3ff] text-[#131b2e]">
                <tr className="font-bold bg-[#faf8ff]">
                  <td className="py-2.5 pr-4">Lương Gross</td>
                  <td className="py-2.5 pr-4 text-xs text-[#6e7977] font-normal">Mức lương trước khấu trừ</td>
                  <td className="py-2.5 text-right">{formatVnd(grossSalary)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4">Bảo hiểm xã hội (BHXH)</td>
                  <td className="py-2.5 pr-4 text-xs text-[#6e7977]">8% × Lương Gross</td>
                  <td className="py-2.5 text-right text-rose-600">- {formatVnd(bhxh)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4">Bảo hiểm y tế (BHYT)</td>
                  <td className="py-2.5 pr-4 text-xs text-[#6e7977]">1.5% × Lương Gross</td>
                  <td className="py-2.5 text-right text-rose-600">- {formatVnd(bhyt)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4">Bảo hiểm thất nghiệp (BHTN)</td>
                  <td className="py-2.5 pr-4 text-xs text-[#6e7977]">1% × Lương Gross</td>
                  <td className="py-2.5 text-right text-rose-600">- {formatVnd(bhtn)}</td>
                </tr>
                <tr className="font-semibold bg-[#faf8ff]">
                  <td className="py-2.5 pr-4">Thu nhập trước thuế</td>
                  <td className="py-2.5 pr-4 text-xs text-[#6e7977] font-normal">Gross − Tổng bảo hiểm (10.5%)</td>
                  <td className="py-2.5 text-right">{formatVnd(preTaxIncome)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4">Giảm trừ gia cảnh bản thân</td>
                  <td className="py-2.5 pr-4 text-xs text-[#6e7977]">Mức cố định theo quy định</td>
                  <td className="py-2.5 text-right text-slate-600">- {formatVnd(personalDeduction)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4">Giảm trừ người phụ thuộc</td>
                  <td className="py-2.5 pr-4 text-xs text-[#6e7977]">
                    {dependents} người × 4.400.000 ₫
                  </td>
                  <td className="py-2.5 text-right text-slate-600">- {formatVnd(dependentDeduction)}</td>
                </tr>
                <tr className="font-semibold bg-[#faf8ff]">
                  <td className="py-2.5 pr-4">Thu nhập tính thuế</td>
                  <td className="py-2.5 pr-4 text-xs text-[#6e7977] font-normal">
                    max(0, Thu nhập trước thuế − Tổng giảm trừ)
                  </td>
                  <td className="py-2.5 text-right">{formatVnd(taxableIncome)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4">Thuế thu nhập cá nhân (TNCN)</td>
                  <td className="py-2.5 pr-4 text-xs text-[#6e7977]">Tính theo biểu thuế lũy tiến 7 bậc</td>
                  <td className="py-2.5 text-right font-semibold text-rose-600">- {formatVnd(tax)}</td>
                </tr>
                <tr className="font-extrabold bg-emerald-50 text-[#005c55] text-sm">
                  <td className="py-3 pr-4">Lương Net (Thực nhận)</td>
                  <td className="py-3 pr-4 text-xs font-medium">Thu nhập trước thuế − Thuế TNCN</td>
                  <td className="py-3 text-right">{formatVnd(netSalary)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Chi tiết biểu thuế TNCN 7 bậc */}
          <div className="pt-2 border-t border-[#f2f3ff] space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6e7977]">
              Chi tiết thuế TNCN lũy tiến từng phần (7 bậc)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#eaedff] text-[#6e7977] text-[11px] uppercase">
                    <th className="py-2 pr-3">Mức thu nhập tính thuế / tháng</th>
                    <th className="py-2 pr-3">Thuế suất</th>
                    <th className="py-2 pr-3 text-right">Phần thu nhập chịu thuế</th>
                    <th className="py-2 text-right">Tiền thuế phải nộp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f2f3ff]">
                  {taxBrackets.map((b) => (
                    <tr
                      key={b.label}
                      className={b.taxAmount > 0 ? 'bg-amber-50/50 font-semibold text-[#131b2e]' : 'text-[#6e7977]'}
                    >
                      <td className="py-2 pr-3">{b.label}</td>
                      <td className="py-2 pr-3">{Math.round(b.rate * 100)}%</td>
                      <td className="py-2 pr-3 text-right">{formatVnd(b.taxablePart)}</td>
                      <td className="py-2 text-right">{formatVnd(b.taxAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
