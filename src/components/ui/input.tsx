import * as React from "react";
import { cn } from "@/utils";

// Extends HTMLInputElement attributes for full API surface; spread intentional.
export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "border-input placeholder:text-muted-foreground focus-visible:ring-ring aria-invalid:border-danger-500 aria-invalid:focus-visible:ring-danger-500 flex h-10 w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-sm transition-colors duration-150 ease-out file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
