import { Link } from "react-router-dom";
import { Home } from "lucide-react";
import Logo from "../components/ui/Logo";
import Button from "../components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <Logo />
      <p className="mt-10 text-7xl font-extrabold text-brand-500">404</p>
      <h1 className="mt-2 text-2xl font-bold">Esta página se ha mudado</h1>
      <p className="mt-2 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
        No encontramos lo que buscas. Quizá el enlace es antiguo o el piso ya está alquilado.
      </p>
      <Link to="/" className="mt-6">
        <Button><Home size={16} /> Volver al inicio</Button>
      </Link>
    </div>
  );
}
