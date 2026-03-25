import { redirect } from "next/navigation";

/** @deprecated Use /top-artists or home hub */
export default function DashboardPage() {
  redirect("/top-artists");
}
