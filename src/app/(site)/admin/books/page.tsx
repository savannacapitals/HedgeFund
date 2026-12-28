import { notFound, redirect } from "next/navigation";
import { founderCheck } from "@/lib/investments/founderServer";
import BooksClient from "./BooksClient";

export const dynamic = "force-dynamic";

/** The founder only. To everyone else this page does not exist. */
export default async function BooksPage() {
    const found = await founderCheck();
    if (!found) redirect("/login?next=/admin/books");
    if (found.verdict === "no") notFound();
    return <BooksClient verified={found.verdict === "ok"} />;
}
