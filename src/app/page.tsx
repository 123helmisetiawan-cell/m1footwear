import { HomePage } from "@/components/homepage-view";
import { resolveAvailableModelUrl } from "@/components/three/model-availability";
import { getHomepageCollections } from "@/modules/catalog/repository";
import { connection } from "next/server";

export default async function HomePageRoute() {
  await connection();

  return (
    <HomePage
      {...(await getHomepageCollections())}
      heroModelUrl={resolveAvailableModelUrl("/models/m1-hero.glb")}
    />
  );
}
