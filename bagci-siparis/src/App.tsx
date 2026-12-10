import { useState } from "react";
import { AdminPage } from "./pages/AdminPage";
import { ReportPage } from "./pages/ReportPage";

export default function App() {
  const [view, setView] = useState<"rapor" | "admin">("rapor");

  if (view === "admin") {
    return <AdminPage onBack={() => setView("rapor")} />;
  }
  return <ReportPage onOpenAdmin={() => setView("admin")} />;
}
