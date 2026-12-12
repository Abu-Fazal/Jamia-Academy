import React, { memo } from "react";

const ProtectedContent = memo(function ProtectedContent({
  children,
  className = "",
}) {
  return (
    <div
      className={`select-none ${className}`.trim()}
      role="region"
      aria-label="Protected content"
    >
      {children}
    </div>
  );
});

export default ProtectedContent;