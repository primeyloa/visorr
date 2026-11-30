"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="error">
      <h1>Something broke</h1>
      <p>Please try again in a moment.</p>
      <button onClick={reset}>Try again</button>
    </div>
  );
}
