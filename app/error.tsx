'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main><section><h1>Something went wrong</h1><p>Try loading this page again.</p><button onClick={reset}>Try again</button></section></main>;
}
