import { createFileRoute, redirect } from "@tanstack/react-router";

// One-off payments will come back through the central assistant; old links go home.
export const Route = createFileRoute("/avulsos")({ beforeLoad: () => { throw redirect({ to: "/" }); } });
