import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";

const useGSAPAnimation = (animationCallback, deps = []) => {
  const scope = useRef(null);

  useLayoutEffect(() => {
    if (!scope.current || typeof animationCallback !== "function") return undefined;

    const ctx = gsap.context(() => {
      animationCallback(scope);
    }, scope);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return scope;
};

export default useGSAPAnimation;
