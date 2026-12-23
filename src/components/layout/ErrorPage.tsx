import { tx } from "../../lib/tx";
import { useEffect } from "react";
import { isRouteErrorResponse, useRouteError } from "react-router";
import { RotateCw } from "lucide-react";
import Button, { ButtonLink } from "../ui/Button";
import { LogoMark } from "../ui/Logo";
import { reportError } from "../../lib/errorReporter";

const NOT_FOUND = 404;

/** Pantalla de error de la app: informa al usuario y nos envía el fallo. */
export default function ErrorPage() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === NOT_FOUND;

  useEffect(() => {
    if (!notFound) reportError(error, "router");
  }, [error, notFound]);

  // Tras desplegar una versión nueva, los chunks antiguos pueden no existir: recargar lo arregla.
  const chunkError = error instanceof Error && /dynamically imported module|Loading chunk/i.test(error.message); // eslint-disable-line ts-patterns/require-regex-example -- casa con "Failed to fetch dynamically imported module" y "Loading chunk 12 failed"

  const kind = notFound ? "notFound" : chunkError ? "update" : "error"; // eslint-disable-line ts-patterns/no-nested-ternary -- tres estados excluyentes
  const COPY = {
    notFound: { title: tx("Esta página no existe"), body: tx("Puede que el enlace esté mal escrito o que el contenido ya no esté disponible.") },
    update: { title: tx("Hay una versión nueva"), body: tx("Hemos actualizado Convivo. Recarga para seguir.") },
    error: { title: tx("Algo ha fallado"), body: tx("Ya nos ha llegado el aviso y lo revisaremos. Prueba a recargar la página.") },
  } as const;

  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-6">
      <div className="max-w-sm text-center">
        <LogoMark className="mx-auto h-12 w-12" />
        <h1 className="mt-6 text-2xl font-bold tracking-tight">{COPY[kind].title}</h1>
        <p className="mt-2 text-sm text-muted">{COPY[kind].body}</p>
        <div className="mt-6 flex justify-center gap-3">
          {!notFound && <Button onClick={() => location.reload()}><RotateCw size={16} /> {tx("Recargar")}</Button>}
          <ButtonLink to="/app" variant="outline">{tx("Ir al inicio")}</ButtonLink>
        </div>
      </div>
    </div>
  );
}
