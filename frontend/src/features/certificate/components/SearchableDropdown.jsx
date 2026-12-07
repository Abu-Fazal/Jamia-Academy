import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { FiChevronDown, FiX, FiCheck } from "react-icons/fi";
import { FaGraduationCap } from "react-icons/fa";
import { FloatingLabel } from "./FloatingLabel";
import { useCertificateFloatingLabel } from "../hooks/useCertificateFloatingLabel";
import {
  certDropdownVariants,
  certFieldItemVariants,
  certShakeVariants,
} from "../motion/certificate.motion";

function SearchableDropdownBase({
  id,
  name,
  options = [],
  value = "",
  label = "Course Name",
  direction = "bottom",
  required = true,
  onChange,
  onBlur,
  error,
  disabled = false,
}) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const listboxId = `${fieldId}-listbox`;
  const errorId = `${fieldId}-error`;

  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState(value);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const optionRefs = useRef([]);
  const isMounted = useRef(false);
  const shakeControls = useAnimationControls();

  const { isFloating, handleFocus, handleBlur } = useCertificateFloatingLabel(search);

  useEffect(() => {
    const matched = options.find(
      (opt) =>
        opt.label.toLowerCase() === String(value).trim().toLowerCase() ||
        opt.value.toLowerCase() === String(value).trim().toLowerCase()
    );
    setSearch(matched ? matched.label : value || "");
  }, [value, options]);

  useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true;
      return;
    }
    if (error) {
      shakeControls.start("shake");
    }
  }, [error, shakeControls]);

  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return options;

    const exactSelected = options.find(
      (opt) => opt.label.toLowerCase() === query
    );
    if (exactSelected) return options;

    const tokens = query.split(/\s+/).filter(Boolean);
    return options.filter((opt) => {
      const labelLower = opt.label.toLowerCase();
      const valueLower = opt.value.toLowerCase();
      return tokens.every(
        (token) => labelLower.includes(token) || valueLower.includes(token)
      );
    });
  }, [search, options]);

  useEffect(() => {
    if (!isOpen) {
      setHighlightedIndex(-1);
      return;
    }
    if (filteredOptions.length === 0) {
      setHighlightedIndex(-1);
      return;
    }
    const selectedIdx = filteredOptions.findIndex(
      (opt) => opt.label.toLowerCase() === search.trim().toLowerCase()
    );
    setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0);
  }, [isOpen, filteredOptions, search]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({
      block: "nearest",
    });
  }, [highlightedIndex, isOpen]);

  const emitBlur = useCallback(
    (nextValue) => {
      handleBlur();
      onBlur?.({
        target: {
          name,
          value: nextValue !== undefined ? nextValue : search,
        },
      });
    },
    [handleBlur, name, onBlur, search]
  );

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        if (isOpen) {
          setIsOpen(false);
          emitBlur(search);
        }
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen, emitBlur, search]);

  const handleSelect = useCallback(
    (option) => {
      setSearch(option.label);
      setIsOpen(false);
      setHighlightedIndex(-1);
      onChange?.({ target: { name, value: option.label } });
      onBlur?.({ target: { name, value: option.label } });
    },
    [name, onBlur, onChange]
  );

  const handleClear = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled) return;
      setSearch("");
      onChange?.({ target: { name, value: "" } });
      setIsOpen(true);
      inputRef.current?.focus();
    },
    [disabled, name, onChange]
  );

  const handleToggle = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled) return;
      if (isOpen) {
        setIsOpen(false);
        emitBlur(search);
      } else {
        setIsOpen(true);
        inputRef.current?.focus();
      }
    },
    [disabled, emitBlur, isOpen, search]
  );

  const handleInputChange = useCallback(
    (event) => {
      const nextValue = event.target.value;
      setSearch(nextValue);
      onChange?.({ target: { name, value: nextValue } });
      if (!isOpen) {
        setIsOpen(true);
      }
    },
    [isOpen, name, onChange]
  );

  const handleKeyDown = useCallback(
    (event) => {
      if (disabled) return;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!isOpen) {
          setIsOpen(true);
          return;
        }
        setHighlightedIndex((prev) =>
          filteredOptions.length === 0
            ? -1
            : prev >= filteredOptions.length - 1
              ? 0
              : prev + 1
        );
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        if (!isOpen) {
          setIsOpen(true);
          return;
        }
        setHighlightedIndex((prev) =>
          filteredOptions.length === 0
            ? -1
            : prev <= 0
              ? filteredOptions.length - 1
              : prev - 1
        );
      } else if (event.key === "Enter" && isOpen) {
        if (highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
          event.preventDefault();
          handleSelect(filteredOptions[highlightedIndex]);
        } else {
          setIsOpen(false);
        }
      } else if (event.key === "Escape") {
        if (isOpen) {
          event.preventDefault();
          setIsOpen(false);
          setHighlightedIndex(-1);
        }
      } else if (event.key === "Tab" && isOpen) {
        setIsOpen(false);
        emitBlur(search);
      }
    },
    [disabled, emitBlur, filteredOptions, handleSelect, highlightedIndex, isOpen, search]
  );

  const activeOptionId =
    isOpen && highlightedIndex >= 0 ? `${fieldId}-option-${highlightedIndex}` : undefined;

  return (
    <motion.div
      ref={containerRef}
      variants={certFieldItemVariants}
      className="relative w-full"
    >
      <motion.div
        variants={certShakeVariants}
        animate={shakeControls}
        initial="idle"
        className="group relative"
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg transition-colors duration-300 ${
            error ? "text-[#E63946]" : "text-white/50"
          }`}
        >
          <FaGraduationCap />
        </span>

        <input
          ref={inputRef}
          id={fieldId}
          name={name}
          type="text"
          role="combobox"
          autoComplete="off"
          required={required}
          disabled={disabled}
          value={search}
          onChange={handleInputChange}
          onFocus={() => {
            handleFocus();
            if (!disabled) setIsOpen(true);
          }}
          onClick={() => {
            if (!disabled && !isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          aria-autocomplete="list"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`peer w-full rounded-full border bg-white/[0.05] py-3.5 pl-11 pr-16 text-[15px] text-white placeholder-transparent outline-none backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] disabled:cursor-not-allowed disabled:opacity-60 ${
            error
              ? "border-[#E63946]/70"
              : "border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:border-white/25 hover:shadow-[0_0_18px_rgba(42,157,143,0.18)] focus:border-[#2A9D8F]/70"
          }`}
        />

        <FloatingLabel
          htmlFor={fieldId}
          text={label}
          isFloating={isFloating || isOpen}
          direction={direction}
        />

        <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {search && !disabled && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClear}
              aria-label="Clear course selection"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2A9D8F]"
            >
              <FiX className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggle}
            aria-label={isOpen ? "Close course list" : "Open course list"}
            aria-expanded={isOpen}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed"
          >
            <FiChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${isOpen ? "rotate-180 text-[#2A9D8F]" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {isOpen && (
          <motion.ul
            id={listboxId}
            role="listbox"
            aria-label={label}
            variants={certDropdownVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="absolute left-0 right-0 z-50 mt-2 max-h-60 overflow-y-auto rounded-2xl border border-white/15 bg-[#0d1420]/95 py-1.5 shadow-[0_16px_48px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
          >
            {filteredOptions.length === 0 ? (
              <li
                role="option"
                aria-selected={false}
                aria-disabled="true"
                className="px-4 py-3 text-center text-sm text-white/60"
              >
                No matching courses found for &ldquo;{search.trim()}&rdquo;
              </li>
            ) : (
              filteredOptions.map((option, index) => {
                const isSelected =
                  option.label.toLowerCase() === search.trim().toLowerCase();
                const isHighlighted = highlightedIndex === index;

                return (
                  <li
                    key={option.value}
                    id={`${fieldId}-option-${index}`}
                    ref={(el) => {
                      optionRefs.current[index] = el;
                    }}
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(option);
                    }}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={`flex cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-left text-sm transition-colors ${
                      isHighlighted
                        ? "bg-[#2A9D8F]/30 text-white"
                        : isSelected
                          ? "bg-white/[0.08] text-[#2A9D8F]"
                          : "text-white/80 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <span className="leading-snug">{option.label}</span>
                    {isSelected && (
                      <FiCheck
                        className="h-4 w-4 shrink-0 text-[#2A9D8F]"
                        aria-hidden="true"
                      />
                    )}
                  </li>
                );
              })
            )}
          </motion.ul>
        )}
      </AnimatePresence>

      <div className="min-h-[1.1rem] pl-4 pt-1">
        {error && (
          <p id={errorId} role="alert" className="text-xs font-medium text-[#E63946]">
            {error}
          </p>
        )}
      </div>
    </motion.div>
  );
}

export const SearchableDropdown = memo(SearchableDropdownBase);