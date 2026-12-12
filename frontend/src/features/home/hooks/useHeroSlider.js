import { useState, useEffect, useRef, useCallback } from "react";

const NORMAL_INTERVAL_MS = 10000;
const HOVER_INTERVAL_MS = 20000;

const useHeroSlider = (slides, { autoplay = true } = {}) => {
  const slideCount = slides.length;

  const [activeIndex, setActiveIndex] = useState(0);
  const [intervalDuration, setIntervalDuration] =
    useState(NORMAL_INTERVAL_MS);

  const intervalRef = useRef(null);

  const goToNext = useCallback(() => {
    setActiveIndex((prev) =>
      slideCount === 0 ? 0 : (prev + 1) % slideCount
    );
  }, [slideCount]);

  const goToPrev = useCallback(() => {
    setActiveIndex((prev) =>
      slideCount === 0 ? 0 : (prev - 1 + slideCount) % slideCount
    );
  }, [slideCount]);

  const goToSlide = useCallback(
    (index) => {
      if (index < 0 || index >= slideCount) return;

      setActiveIndex(index);
    },
    [slideCount]
  );

  const speedUp = useCallback(() => {
    setIntervalDuration(HOVER_INTERVAL_MS);
  }, []);

  const speedDown = useCallback(() => {
    setIntervalDuration(NORMAL_INTERVAL_MS);
  }, []);

  /*
   * Image slides ke liye autoplay. Hover yahan duration badha deta hai.
   */
  useEffect(() => {
    if (!autoplay || slideCount <= 1) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      return undefined;
    }

    intervalRef.current = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, intervalDuration);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [autoplay, slideCount, intervalDuration]);

  return {
    activeIndex,
    goToNext,
    goToPrev,
    goToSlide,
    speedUp,
    speedDown,
  };
};

export default useHeroSlider;