import { ViewTransition } from "react";

/**
 * Shown the moment a link is pressed, while the next page is put together on the server.
 * It stays invisible for the first 150 ms, so quick pages go straight to their content,
 * and fades out underneath the content when that arrives.
 */
export default function Loading() {
  return (
    <ViewTransition exit="skeleton-out" default="none">
      <div role="status" aria-label="Loading page" className="loading-screen mx-auto w-full max-w-6xl px-5 py-10 sm:py-14">
        <div className="skeleton h-4 w-32" />
        <div className="skeleton mt-4 h-10 w-full max-w-xl" />
        <div className="skeleton mt-3 h-4 w-full max-w-md" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="skeleton h-44" />
          <div className="skeleton h-44" />
          <div className="skeleton hidden h-44 lg:block" />
        </div>
      </div>
    </ViewTransition>
  );
}
