import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>Not found</h1>
      <p className="lede">There&apos;s no pitcher by that name in the sheet.</p>
      <Link href="/">← Back to the overview</Link>
    </>
  );
}
