
import { tx } from "../lib/tx";
import { Home } from "lucide-react";
import Logo from "../components/ui/Logo";
import { ButtonLink } from "../components/ui/Button";

export default function NotFound() {
  return (
    <div data-testid="not-found" className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <Logo />
      <p className="mt-10 text-7xl font-extrabold text-brand-500 dark:text-brand-300">404</p>
      <h1 className="mt-2 text-2xl font-bold">{tx("Esta página se ha mudado")}</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        {tx("No encontramos lo que buscas. Quizá el enlace es antiguo o el piso ya está alquilado.")}
      </p>
      <ButtonLink to="/" className="mt-6"><Home size={16} /> {tx("Volver al inicio")}</ButtonLink>
    </div>
  );
}
