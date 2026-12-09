import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { resolveDoor } from "@/server/services/checkin";

import { DoorClient } from "./door-client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Door", robots: { index: false, follow: false } };

export default async function DoorPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const event = await resolveDoor(token);
  if (!event) notFound();
  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <DoorClient token={token} title={event.title} />
    </main>
  );
}
