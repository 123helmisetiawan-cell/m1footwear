import { NextResponse } from "next/server";
import { searchSuggest } from "@/modules/catalog/repository";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().slice(0, 80);

  if (q.length < 2) {
    return NextResponse.json(
      { items: [], query: q },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const result = await searchSuggest(q, 6);
  return NextResponse.json(
    {
      query: q,
      dataSource: result.dataSource,
      items: result.items,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
