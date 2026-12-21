import {
  ConsentManager,
  PrivacySettingsButton,
} from "@/components/consent/consent-manager";
import { Providers } from "@/components/providers";
import { Button } from "@/components/ui/button";

function NotFoundPage() {
  return (
    <Providers>
      <ConsentManager />
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
        <p className="text-6xl font-bold text-primary">404</p>
        <h1 className="text-2xl font-semibold text-foreground">
          Page not found
        </h1>
        <p className="max-w-sm text-muted-foreground">
          The page you are looking for does not exist or has been moved.
        </p>
        <Button asChild>
          <a href="/">Go home</a>
        </Button>
        <PrivacySettingsButton className="text-sm text-muted-foreground hover:text-foreground" />
      </main>
    </Providers>
  );
}

export default NotFoundPage;
