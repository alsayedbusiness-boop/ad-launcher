import { Suspense } from "react";
import { Launcher } from "./launcher";
export default function Page() {
  return <Suspense fallback={null}><Launcher /></Suspense>;
}
