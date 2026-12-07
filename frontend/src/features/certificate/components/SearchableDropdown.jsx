import { useState, useMemo, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { FaSearch, FaChevronDown, FaGraduationCap } from "react-icons/fa";

export const SearchableDropdown = ({
  options,
  value,
  label,
  onChange,
  error,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState(value || "");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef = useRef(null);

  const filteredOptions = useMemo(() => {
    if (!search) return options;
    const s = search.toLowerCase();
    return options.filter((opt) =>
      opt.label.toLowerCase().includes(s) || opt.value.toLowerCase().includes(s)
    );
  }, [search, options]);

  useEffect(() => {
    const selectedOption = options.find((opt) => opt.value === value);
    setSearch(selectedOption?.label || value || "");
    setHighlightedIndex(filteredOptions.length > 0 ? 0 : -1);
  }, [value, options, filteredOptions.length]);

  const handleSelect = (option) => {
    onChange(option.value);
    setSearch(option.label);
    setIsOpen(false);
    setHighlightedIndex(-1);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((p) =>
        p >= filteredOptions.length - 1 ? 0 : p + 1
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((p) => (p <= 0 ? filteredOptions.length - 1 : p - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
        handleSelect(filteredOptions[highlightedIndex]);
      } else if (isOpen) setIsOpen(false);
    } else if (e.key === "Escape") {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const selectedOption = options.find((opt) => opt.value === value);

  return (
    <div className="relative w-full">
      <div className="group relative w-full">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg transition-colors duration-300 ${error
            ? "text-[#E63946]"
            : "text-white/50"}
          `}
        >
          <FaGraduationCap />
        </span>
        <input
          ref={inputRef}
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(true);
          }}
          onBlur={() => setTimeout(() => { setIsOpen(false); setHighlightedIndex(-1); }, 250)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={`Select ${label}...`}
          className={`peer w-full rounded-full border bg-white/[0.05] py-3.5 pl-11 pr-10 text-[15px] text-white placeholder-gray-500 outline-none backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] disabled:cursor-not-allowed disabled:opacity-60 ${error
            ? "border-[#E63946]/70"
            : "border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:border-white/25 hover:shadow-[0_0_18px_rgba(42,157,143,0.18)] focus:border-[#2A9D8F]/70"
          }`}
        />
        <div className="absolute right-4 top-1/2 -translate-y-1/2">
          {search ? (
            <button
              onClick={(e) => { e.stopPropagation(); setSearch(""); }}
              className="text-gray-500 hover:text-white"
            >
              <FaSearch className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
              className="text-gray-500 hover:text-white transition-transform duration-200"
            >
              <FaChevronDown className={`w-4 h-4 ${isOpen ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          className="absolute z-50 mt-2 w-full bg-[#1E293B] border border-[#334155] rounded-xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto scrollbar-thin scrollbar-thumb-[#334155] scrollbar-track-transparent"
        >
          <div className="p-2 bg-[#0F172A]/50 border-b border-[#334155]">
            <div className="flex items-center gap-2">
              <FaSearch className="w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
                placeholder="Search courses..."
                className="flex-1 bg-transparent text-white text-sm outline-none placeholder-gray-500"
              />
            </div>
          </div>
          <AnimatePresence mode="wait">
            {filteredOptions.length === 0 ? (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-4 text-center text-gray-500 text-sm">
                No courses found matching "{search}"
              </motion.div>
            ) : (
              filteredOptions.map((option, index) => (
                <motion.div
                  key={option.value}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(option);
                  }}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={`cursor-pointer px-4 py-3 text-sm transition-colors ${highlightedIndex === index ? "bg-[#2A9D8F] text-white" : "text-gray-300 hover:bg-[#334155]"}`}
                >
                  {option.label}
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};