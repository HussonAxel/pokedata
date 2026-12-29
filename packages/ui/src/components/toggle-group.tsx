import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { toggleVariants } from "@pokedata/ui/components/toggle";
import { cn } from "@pokedata/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

const toggleGroupVariants = cva("group/toggle-group flex items-center", {
  variants: {
    variant: {
      default: "w-fit flex-wrap gap-1",
      outline: "w-fit flex-wrap gap-2",
      segment: "w-full rounded-full bg-muted p-1",
    },
  },
  defaultVariants: { variant: "default" },
});

const ToggleGroupContext = React.createContext<VariantProps<typeof toggleVariants>>({
  variant: "default",
  size: "default",
});

function ToggleGroup({
  className,
  variant = "default",
  size = "default",
  children,
  ...props
}: ToggleGroupPrimitive.Props & VariantProps<typeof toggleVariants>) {
  const context = React.useMemo(() => ({ variant, size }), [variant, size]);
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      className={cn(toggleGroupVariants({ variant }), className)}
      {...props}
    >
      <ToggleGroupContext.Provider value={context}>{children}</ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
  );
}

function ToggleGroupItem({ className, ...props }: TogglePrimitive.Props) {
  const { variant, size } = React.useContext(ToggleGroupContext);
  return (
    <TogglePrimitive
      data-slot="toggle-group-item"
      data-cuelume-toggle=""
      className={cn(toggleVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { ToggleGroup, ToggleGroupItem };
