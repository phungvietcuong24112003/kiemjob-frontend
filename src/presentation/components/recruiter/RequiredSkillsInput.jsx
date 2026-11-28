import React, { useState, useEffect, useMemo, useRef } from 'react';
import jobPostApi from '../../../infrastructure/api/jobPostApi';

let cachedSkillsPromise = null;

function loadSystemSkills() {
  if (!cachedSkillsPromise) {
    cachedSkillsPromise = jobPostApi
      .getAllSkills()
      .then((res) => {
        const list = Array.isArray(res) ? res : [];
        const seen = new Set();
        const names = [];
        for (const item of list) {
          const name = (typeof item === 'string' ? item : item?.name || '').trim();
          if (name && !seen.has(name.toLowerCase())) {
            seen.add(name.toLowerCase());
            names.push(name);
          }
        }
        return names;
      })
      .catch(() => {
        cachedSkillsPromise = null;
        return [];
      });
  }
  return cachedSkillsPromise;
}

/**
 * Component nhập danh sách kỹ năng chuyên môn yêu cầu (Required Skills)
 * - Gợi ý autocomplete từ danh mục kỹ năng chuẩn của hệ thống
 * - Tự động tách khi dán chuỗi nhiều kỹ năng ngăn cách bởi dấu phẩy, chấm phẩy hoặc xuống dòng
 * - Tự động trim, gộp khoảng trắng thừa, chống trùng (không phân biệt hoa/thường)
 * - Giới hạn tối đa maxSkills (mặc định 15)
 */
export default function RequiredSkillsInput({
  value = [],
  onChange,
  maxSkills = 15,
  placeholder = 'Nhập kỹ năng và nhấn Enter (VD: Java, Spring Boot, PostgreSQL)...',
  compact = false,
}) {
  const [inputValue, setInputValue] = useState('');
  const [hint, setHint] = useState('');
  const [systemSkills, setSystemSkills] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  const skills = Array.isArray(value) ? value : [];

  useEffect(() => {
    let mounted = true;
    loadSystemSkills().then((names) => {
      if (mounted) setSystemSkills(names);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowDropdown(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = inputValue.trim().toLowerCase();
    if (!q || skills.length >= maxSkills) return [];
    const selectedSet = new Set(skills.map((s) => s.toLowerCase()));
    return systemSkills
      .filter((s) => !selectedSet.has(s.toLowerCase()) && s.toLowerCase().includes(q))
      .slice(0, 8);
  }, [inputValue, systemSkills, skills, maxSkills]);

  const addManySkills = (rawItems) => {
    const next = [...skills];
    const seen = new Set(next.map((s) => s.toLowerCase()));
    let skippedDup = false;
    let reachedLimit = false;

    for (const raw of rawItems) {
      const cleaned = (raw || '').trim().replace(/\s+/g, ' ');
      if (!cleaned) continue;
      if (next.length >= maxSkills) {
        reachedLimit = true;
        break;
      }
      const key = cleaned.toLowerCase();
      if (seen.has(key)) {
        skippedDup = true;
        continue;
      }
      seen.add(key);
      next.push(cleaned);
    }

    if (next.length !== skills.length) {
      onChange?.(next);
    }

    if (reachedLimit) {
      setHint(`Tối đa ${maxSkills} kỹ năng yêu cầu.`);
    } else if (skippedDup && next.length === skills.length) {
      setHint('Kỹ năng đã tồn tại.');
    } else {
      setHint('');
    }
    setInputValue('');
    setShowDropdown(false);
    setActiveIndex(-1);
  };

  const addSkill = (raw) => {
    const text = raw || '';
    if (/[,;\n]/.test(text)) {
      addManySkills(text.split(/[,;\n]+/));
    } else {
      addManySkills([text]);
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData?.getData('text');
    if (pasted && /[,;\n]/.test(pasted)) {
      e.preventDefault();
      addManySkills(pasted.split(/[,;\n]+/));
    }
  };

  const removeSkill = (indexToRemove) => {
    setHint('');
    onChange?.(skills.filter((_, idx) => idx !== indexToRemove));
  };

  const handleKeyDown = (e) => {
    if (showDropdown && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
        return;
      }
      if (e.key === 'Escape') {
        setShowDropdown(false);
        setActiveIndex(-1);
        return;
      }
      if (e.key === 'Enter' && activeIndex >= 0 && suggestions[activeIndex]) {
        e.preventDefault();
        addSkill(suggestions[activeIndex]);
        return;
      }
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      addSkill(inputValue);
    }
  };

  return (
    <div ref={containerRef} className="space-y-2 relative">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-[#6e7977]">
          Nhấn <strong>Enter</strong> để thêm từng kỹ năng hoặc dán danh sách cách nhau bởi dấu phẩy
        </span>
        <span className="text-[11px] font-bold text-[#005c55]">
          {skills.length}/{maxSkills} kỹ năng
        </span>
      </div>

      <div className="flex items-center gap-2 relative">
        <div className="flex-1 relative">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              setShowDropdown(true);
              setActiveIndex(-1);
              if (hint) setHint('');
            }}
            onFocus={() => {
              if (inputValue.trim()) setShowDropdown(true);
            }}
            onPaste={handlePaste}
            onKeyDown={handleKeyDown}
            disabled={skills.length >= maxSkills}
            placeholder={skills.length >= maxSkills ? `Đã đạt giới hạn ${maxSkills} kỹ năng` : placeholder}
            className={`w-full px-3.5 ${compact ? 'h-10' : 'h-11'} rounded-xl bg-[#f2f3ff] text-xs sm:text-sm font-medium text-[#131b2e] border border-transparent focus:border-[#005c55] focus:bg-white outline-none transition-colors disabled:opacity-60`}
          />

          {showDropdown && suggestions.length > 0 && (
            <ul className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto py-1">
              {suggestions.map((item, idx) => (
                <li key={item}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      addSkill(item);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors flex items-center justify-between ${
                      idx === activeIndex
                        ? 'bg-[#9cf2e8]/40 text-[#00382e]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{item}</span>
                    <span className="text-[10px] font-bold text-[#005c55] opacity-75">Gợi ý</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={() => addSkill(inputValue)}
          disabled={!inputValue.trim() || skills.length >= maxSkills}
          className={`px-3.5 ${compact ? 'h-10' : 'h-11'} rounded-xl bg-[#005c55] hover:bg-[#0f766e] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer shrink-0`}
        >
          Thêm
        </button>
      </div>

      {hint && (
        <p className="text-[11px] font-medium text-amber-700">{hint}</p>
      )}

      {skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {skills.map((skill, idx) => (
            <span
              key={`${skill}-${idx}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#9cf2e8]/60 text-[#00382e] border border-[#005c55]/20"
            >
              <span>{skill}</span>
              <button
                type="button"
                onClick={() => removeSkill(idx)}
                className="hover:opacity-75 p-0.5 ml-0.5 cursor-pointer"
                title={`Xóa ${skill}`}
              >
                <span className="material-symbols-outlined text-[13px]">close</span>
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
