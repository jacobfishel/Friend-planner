import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24">
      <h1>Off the map</h1>
      <p className="mt-4 text-lg">This page doesn&apos;t exist, or it belongs to a group you&apos;re not in. <Link href="/" className="textlink">Go home</Link></p>
    </main>
  );
}
