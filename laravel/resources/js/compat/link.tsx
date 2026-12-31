import { Link as InertiaLink } from "@inertiajs/react";
import type { ComponentProps } from "react";

type LinkProps = ComponentProps<typeof InertiaLink> & {
  prefetch?: boolean;
};

export default function Link({ prefetch: _prefetch, ...props }: LinkProps) {
  return <InertiaLink {...props} />;
}
