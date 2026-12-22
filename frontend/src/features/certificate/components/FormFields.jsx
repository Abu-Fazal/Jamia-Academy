import { memo } from "react";
import { motion as Motion } from "motion/react";
import { CERTIFICATE_FIELDS } from "../data/certificate.data";
import { certFieldsContainerVariants } from "../motion/certificate.motion";
import { AnimatedInput } from "./AnimatedInput";
import { SearchableDropdown } from "./SearchableDropdown";

function FormFieldsBase({
  formData,
  errors,
  onChange,
  onBlur,
  disabled,
  courseOptions,
}) {
  return (
    <Motion.div
      variants={certFieldsContainerVariants}
      initial="hidden"
      animate="visible"
      className="flex flex-col gap-4"
    >
      {CERTIFICATE_FIELDS.map((field) => {
        if (field.type === "select") {
          return (
            <SearchableDropdown
              key={field.id}
              id={field.id}
              name={field.name}
              options={
                field.name === "courseName" && Array.isArray(courseOptions)
                  ? courseOptions
                  : field.options || []
              }
              value={formData[field.name] || ""}
              label={field.label}
              direction={field.direction}
              required={field.required}
              onChange={onChange}
              onBlur={onBlur}
              error={errors[field.name]}
              disabled={disabled}
            />
          );
        }
        return (
          <AnimatedInput
            key={field.id}
            field={field}
            value={formData[field.name]}
            error={errors[field.name]}
            onChange={onChange}
            onBlur={onBlur}
            disabled={disabled}
          />
        );
      })}
    </Motion.div>
  );
}

export const FormFields = memo(FormFieldsBase);
