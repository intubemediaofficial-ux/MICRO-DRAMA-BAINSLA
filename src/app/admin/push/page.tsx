import Link from "next/link";
import { getSession } from "@/server/auth";
import { prisma } from "@/server/db";
import { publicSeriesWhere } from "@/server/publishing";
import PushForm from "./push-form";

export default async function AdminPushPage() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN")
    return (
      <div className="p-8">
        <h1 className="text-3xl font-black">Admin access required</h1>
        <Link
          href={`/login?returnTo=${encodeURIComponent("/admin/push")}`}
          className="mt-5 inline-block rounded-full bg-rose-500 px-5 py-3"
        >
          Sign in
        </Link>
      </div>
    );
  const series = await prisma.series.findMany({
    where: publicSeriesWhere,
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });
  return (
    <main className="mx-auto max-w-5xl p-5 pb-24">
      <h1 className="text-3xl font-black">Push notifications</h1>
      <p className="mt-2 text-sm text-zinc-400">
        Send a message to registered devices. Series audiences include My List and watch history.
      </p>
      <PushForm series={series} />
    </main>
  );
}
