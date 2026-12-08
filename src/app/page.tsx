import { getMessages, defaultLocale } from "@/i18n";

export default function HomePage() {
  const messages = getMessages(defaultLocale);
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
      <h1 className="text-4xl font-bold tracking-tight">{messages.appName}</h1>
      <p className="mt-4 max-w-md text-lg text-neutral-600">{messages.tagline}</p>
    </main>
  );
}
