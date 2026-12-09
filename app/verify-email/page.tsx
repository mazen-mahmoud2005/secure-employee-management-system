import Link from 'next/link';

export default async function VerifyEmail({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <main><section>
    <h1>Verify your email</h1>
    <p>{status === 'error' ? 'This link could not be verified. Request a new link.' : 'Check your work email for your confirmation link.'}</p>
    <Link href="/login">Back to sign in</Link>
  </section></main>;
}
