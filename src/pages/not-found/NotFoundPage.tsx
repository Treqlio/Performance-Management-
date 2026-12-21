import { Providers } from "@/components/providers";
import { Button } from "@/components/ui/button";

function NotFoundPage() {
  return (
    <Providers>
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
        <p className="text-primary text-6xl font-bold">404</p>
        <h1 className="text-foreground text-2xl font-semibold">Page not found</h1>
        <p className="text-muted-foreground max-w-sm">
          The page you are looking for does not exist or has been moved.
        </p>
        <Button asChild>
          <a href="/">Go home</a>
        </Button>
      </main>
    </Providers>
  );
}

export default NotFoundPage;
