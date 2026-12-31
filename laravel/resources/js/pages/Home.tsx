import { Head } from "@inertiajs/react";
import { HomePage, type HomePageData } from "@/components/homepage-view";
import { ApplicationShell } from "../components/application-shell";

export default function Home({
  heroModelUrl,
  ...data
}: HomePageData) {
  return (
    <ApplicationShell>
      <Head title="M1 Footwear — Katalog Sepatu" />
      <HomePage {...data} heroModelUrl={heroModelUrl} />
    </ApplicationShell>
  );
}
