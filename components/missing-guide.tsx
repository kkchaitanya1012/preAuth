import Link from "next/link";

export function MissingGuide({ failed }: { failed: boolean }) {
  return (
    <main className="mx-auto max-w-[1200px] px-5 py-16 md:px-8">
      <h1 className="text-verdict font-bold">{failed ? "This guide could not be loaded" : "There is no guide at this link"}</h1>
      <p className="mt-3 max-w-[60ch] text-muted">
        {failed
          ? "The guide store did not answer. Reload the page in a minute."
          : "The link may be incomplete, or the guide was never finished. Search for the app to make a new one."}
      </p>
      <Link href="/" className="btn btn-primary mt-6">
        Search for an app
      </Link>
    </main>
  );
}
