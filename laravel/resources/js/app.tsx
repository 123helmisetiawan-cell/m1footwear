import { createInertiaApp } from "@inertiajs/react";
import { createRoot } from "react-dom/client";
import "./bootstrap";

const pages = import.meta.glob("./pages/**/*.tsx");

void createInertiaApp({
  resolve: async (name) => {
    const loadPage = pages[`./pages/${name}.tsx`];
    if (!loadPage) {
      throw new Error(`Halaman Inertia "${name}" tidak terdaftar.`);
    }

    return loadPage();
  },
  setup({ el, App, props }) {
    createRoot(el).render(<App {...props} />);
  },
  progress: {
    color: "#6e262c",
  },
});
