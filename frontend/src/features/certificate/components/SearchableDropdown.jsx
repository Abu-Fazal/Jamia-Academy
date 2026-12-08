import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { FiCheck, FiChevronDown, FiSearch, FiX } from "react-icons/fi";
import { FaGraduationCap } from "react-icons/fa";
import { FloatingLabel } from "./FloatingLabel";
import { useCertificateFloatingLabel } from "../hooks/useCertificateFloatingLabel";
import { useCertificateReducedMotion } from "../hooks/useCertificateReducedMotion";
import {
  certFieldItemVariants,
  certShakeVariants,
  getCertOverlayPanelVariants,
  getCertOverlayVariants,
} from "../motion/certificate.motion";
import {
  lockBodyScroll,
  unlockBodyScroll,
} from "../../../shared/hooks/useLockBodyScroll";
import { getLenisInstance } from "../../../app/providers/SmoothScroll";

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

function normalizeLabel(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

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
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [mounted, setMounted] = useState(false);

  const triggerRef = useRef(null);
  const overlayRef = useRef(null);
  const searchInputRef = useRef(null);
  const optionRefs = useRef([]);
  const errorShakeReady = useRef(false);
  const isOpenRef = useRef(false);
  const shakeControls = useAnimationControls();
  const prefersReducedMotion = useCertificateReducedMotion();

  const { isFloating, handleFocus, handleBlur } =
    useCertificateFloatingLabel(value);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const filteredOptions = useMemo(() => {
    const normalizedQuery = normalizeLabel(query);
    if (!normalizedQuery) {
      return options;
    }

    const exactSelected = options.find(
      (option) => normalizeLabel(option.label) === normalizedQuery
    );
    if (exactSelected) {
      return options;
    }

    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
    return options.filter((option) => {
      const labelLower = option.label.toLowerCase();
      const valueLower = option.value.toLowerCase();
      return tokens.every(
        (token) => labelLower.includes(token) || valueLower.includes(token)
      );
    });
  }, [options, query]);

  useEffect(() => {
    if (!isOpen) {
      setHighlightedIndex(-1);
      return;
    }
    if (filteredOptions.length === 0) {
      setHighlightedIndex(-1);
      return;
    }
    const selectedIndex = filteredOptions.findIndex(
      (option) => normalizeLabel(option.label) === normalizeLabel(value)
    );
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
  }, [filteredOptions, isOpen, value]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) {
      return;
    }
    optionRefs.current[highlightedIndex]?.scrollIntoView({
      block: "nearest",
    });
  }, [highlightedIndex, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const lenis = getLenisInstance();
    lockBodyScroll(lenis);
    return () => unlockBodyScroll(lenis);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const frame = requestAnimationFrame(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  useEffect(() => {
    if (!errorShakeReady.current) {
      errorShakeReady.current = true;
      return;
    }
    if (error) {
      shakeControls.start("shake");
    }
  }, [error, shakeControls]);

  const openMenu = useCallback(() => {
    if (disabled || isOpenRef.current) {
      return;
    }
    isOpenRef.current = true;
    setQuery("");
    setHighlightedIndex(-1);
    setIsOpen(true);
  }, [disabled]);

  const closeMenu = useCallback(() => {
    if (!isOpenRef.current) {
      return;
    }
    isOpenRef.current = false;
    setIsOpen(false);
    setHighlightedIndex(-1);
    requestAnimationFrame(() =>
      triggerRef.current?.focus({ preventScroll: true })
    );
  }, []);

  const selectOption = useCallback(
    (option) => {
      isOpenRef.current = false;
      setQuery(option.label);
      setIsOpen(false);
      setHighlightedIndex(-1);
      onChange?.({ target: { name, value: option.label } });
      onBlur?.({ target: { name, value: option.label } });
      requestAnimationFrame(() =>
        triggerRef.current?.focus({ preventScroll: true })
      );
    },
    [name, onBlur, onChange]
  );

  const moveHighlight = useCallback(
    (direction) => {
      setHighlightedIndex((previous) => {
        if (filteredOptions.length === 0) {
          return -1;
        }
        if (previous < 0) {
          return direction > 0 ? 0 : filteredOptions.length - 1;
        }
        const next = previous + direction;
        if (next < 0) {
          return filteredOptions.length - 1;
        }
        if (next >= filteredOptions.length) {
          return 0;
        }
        return next;
      });
    },
    [filteredOptions.length]
  );

  const handleSearchKeyDown = useCallback(
    (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        moveHighlight(1);
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        moveHighlight(-1);
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        const option = filteredOptions[highlightedIndex];
        if (option) {
          selectOption(option);
        }
      }
    },
    [filteredOptions, highlightedIndex, moveHighlight, selectOption]
  );

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleDocumentKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const container = overlayRef.current;
      if (!container) {
        return;
      }

      const focusableNodes = Array.from(
        container.querySelectorAll(FOCUSABLE_SELECTOR)
      ).filter((node) => node.offsetParent !== null);
      if (focusableNodes.length === 0) {
        return;
      }

      const first = focusableNodes[0];
      const last = focusableNodes[focusableNodes.length - 1];
      const activeInside = container.contains(document.activeElement);

      if (event.shiftKey) {
        if (!activeInside || document.activeElement === first) {
          event.preventDefault();
          last.focus();
        }
        return;
      }

      if (!activeInside || document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => document.removeEventListener("keydown", handleDocumentKeyDown);
  }, [closeMenu, isOpen]);

  const handleTriggerBlur = useCallback(
    (event) => {
      handleBlur();
      if (isOpenRef.current) {
        return;
      }
      onBlur?.(event);
    },
    [handleBlur, onBlur]
  );

  const handleTriggerKeyDown = useCallback(
    (event) => {
      if (
        event.key === "Enter" ||
        event.key === " " ||
        event.key === "ArrowDown"
      ) {
        event.preventDefault();
        openMenu();
      }
    },
    [openMenu]
  );

  const handleClear = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled) {
        return;
      }
      setQuery("");
      onChange?.({ target: { name, value: "" } });
      if (isOpenRef.current) {
        searchInputRef.current?.focus();
      } else {
        openMenu();
      }
    },
    [disabled, name, onChange, openMenu]
  );

  const handleChevronClick = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (isOpenRef.current) {
        closeMenu();
      } else {
        openMenu();
      }
    },
    [closeMenu, openMenu]
  );

  const activeOptionId =
    isOpen && highlightedIndex >= 0
      ? `${fieldId}-option-${highlightedIndex}`
      : undefined;

  const overlayVariants = getCertOverlayVariants(prefersReducedMotion);
  const panelVariants = getCertOverlayPanelVariants(prefersReducedMotion);

  return (
    <>
      <motion.div variants={certFieldItemVariants} className="w-full">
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
            ref={triggerRef}
            id={fieldId}
            name={name}
            type="text"
            readOnly
            autoComplete="off"
            role="combobox"
            required={required}
            disabled={disabled}
            value={value}
            placeholder=" "
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            aria-controls={isOpen ? listboxId : undefined}
            aria-autocomplete="none"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            onFocus={handleFocus}
            onBlur={handleTriggerBlur}
            onClick={openMenu}
            onKeyDown={handleTriggerKeyDown}
            className={`peer w-full cursor-pointer rounded-full border bg-white/[0.05] py-3.5 pl-11 pr-16 text-[15px] text-white placeholder-transparent outline-none backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] disabled:cursor-not-allowed disabled:opacity-60 ${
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
            {value && !disabled && (
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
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
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleChevronClick}
              aria-label={isOpen ? "Close course list" : "Open course list"}
              aria-expanded={isOpen}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed"
            >
              <FiChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  isOpen ? "rotate-180 text-[#2A9D8F]" : ""
                }`}
                aria-hidden="true"
              />
            </button>
          </div>
        </motion.div>

        <div className="min-h-[1.1rem] pl-4 pt-1">
          {error && (
            <p
              id={errorId}
              role="alert"
              className="text-xs font-medium text-[#E63946]"
            >
              {error}
            </p>
          )}
        </div>
      </motion.div>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                key="certificate-course-overlay"
                ref={overlayRef}
                role="dialog"
                aria-modal="true"
                aria-label={`Select ${label}`}
                variants={overlayVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                onClick={closeMenu}
                className="fixed inset-0 z-[120] bg-[#070b12]/95 backdrop-blur-2xl"
              >
                <motion.div
                  variants={panelVariants}
                  onClick={(event) => event.stopPropagation()}
                  className="mx-auto flex h-full w-full max-w-2xl flex-col px-4 sm:px-6"
                >
                  <header className="flex items-start justify-between gap-4 pb-4 pt-6">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#2A9D8F]">
                        Select Course
                      </p>
                      <h2 className="mt-1 truncate font-[Poppins] text-xl font-bold text-white sm:text-2xl">
                        {label}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={closeMenu}
                      aria-label="Close course list"
                      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white/70 transition-colors hover:bg-white/[0.12] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2A9D8F]"
                    >
                      <FiX className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </header>

                  <div className="relative mb-3">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-white/50"
                    >
                      <FiSearch className="h-5 w-5" />
                    </span>
                    <input
                      ref={searchInputRef}
                      id={`${fieldId}-search`}
                      type="text"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      onKeyDown={handleSearchKeyDown}
                      placeholder="Search course name..."
                      role="combobox"
                      aria-expanded={true}
                      aria-controls={listboxId}
                      aria-autocomplete="list"
                      aria-activedescendant={activeOptionId}
                      className="w-full rounded-full border border-white/15 bg-white/[0.06] py-3.5 pl-11 pr-12 text-[15px] text-white placeholder:text-white/40 outline-none backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] focus:border-[#2A9D8F]/70"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuery("");
                          searchInputRef.current?.focus();
                        }}
                        aria-label="Clear search"
                        className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2A9D8F]"
                      >
                        <FiX className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <ul
                    id={listboxId}
                    role="listbox"
                    aria-label={label}
                    data-lenis-prevent
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-[#0d1420]/80 py-1.5 shadow-[0_16px_48px_rgba(0,0,0,0.65)] backdrop-blur-2xl [scrollbar-color:#2A9D8F_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[linear-gradient(180deg,#2A9D8F,#5CC9BD)] [&::-webkit-scrollbar-thumb:hover]:bg-[#F4A261] [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-1.5"
                  >
                    {filteredOptions.length === 0 ? (
                      <li
                        role="option"
                        aria-selected={false}
                        aria-disabled="true"
                        className="px-4 py-8 text-center text-sm text-white/60"
                      >
                        No matching courses found for &ldquo;{query.trim()}
                        &rdquo;
                      </li>
                    ) : (
                      filteredOptions.map((option, index) => {
                        const isSelected =
                          normalizeLabel(option.label) === normalizeLabel(value);
                        const isHighlighted = highlightedIndex === index;

                        return (
                          <li
                            key={option.value}
                            id={`${fieldId}-option-${index}`}
                            ref={(element) => {
                              optionRefs.current[index] = element;
                            }}
                            role="option"
                            aria-selected={isSelected}
                            onMouseEnter={() => setHighlightedIndex(index)}
                            onClick={() => selectOption(option)}
                            className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left text-sm transition-colors ${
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
                  </ul>

                  <p className="py-4 text-center text-xs text-white/40">
                    Scroll to browse all courses. Select one to continue.
                  </p>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}

export const SearchableDropdown = memo(SearchableDropdownBase);
