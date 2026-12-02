import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/entradas")({ beforeLoad: () => { throw redirect({ to: "/calendario" }); } });
