import { requireAccount } from "@/modules/auth/server";
import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import { canVisit, routeFor } from "@/modules/navigation/routes";
import { PanelContent } from "@/modules/navigation/PanelContent";

type Props = {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ accion?: string; indicador?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { section } = await params;
  return { title: "Notika · " + (routeFor("/" + section)?.title ?? "Panel") };
}

export default async function SectionPage({ params, searchParams }: Props) {
  const { section } = await params;
  const route = routeFor("/" + section);
  if (!route) notFound();
  if (!canVisit(await requireAccount(), route.slug)) redirect("/dashboard");
  const { accion, indicador } = await searchParams;
  return <PanelContent slug={section} action={accion} metric={indicador} />;
}
