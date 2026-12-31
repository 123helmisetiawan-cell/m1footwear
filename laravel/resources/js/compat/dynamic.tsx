import { lazy, Suspense, type ComponentType } from "react";

interface DynamicOptions<Props> {
  loading?: ComponentType;
  ssr?: boolean;
}

export default function dynamic<Props extends object>(
  importer: () => Promise<{ default: ComponentType<Props> }>,
  options: DynamicOptions<Props> = {},
): ComponentType<Props> {
  const LazyComponent = lazy(importer);
  const Loading = options.loading;

  function DynamicComponent(props: Props) {
    return (
      <Suspense fallback={Loading ? <Loading /> : null}>
        <LazyComponent {...props} />
      </Suspense>
    );
  }

  return DynamicComponent;
}
