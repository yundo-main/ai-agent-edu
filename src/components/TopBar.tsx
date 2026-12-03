import Link from "next/link";
import UserMenu from "./UserMenu";

export default function TopBar({ title, active = "curriculum" }: { title: string; active?: "curriculum" | "dashboard" }) {
  return (
    <header className="topbar">
      <Link href="/" className="logo">
        <span className="logo-mark" aria-hidden="true"><span /><span /><span /><span /></span>
        {title}
      </Link>
      <nav>
        <Link href="/#curriculum" className={active === "curriculum" ? "on" : undefined}>커리큘럼</Link>
        <Link href="/dashboard" className={active === "dashboard" ? "on" : undefined}>대시보드</Link>
      </nav>
      <UserMenu />
    </header>
  );
}
