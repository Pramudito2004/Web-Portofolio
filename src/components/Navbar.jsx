"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const pathname = usePathname();

  const navItems = [
    { name: "Home", path: "/" },
    { name: "Projects", path: "/projects" },
    // { name: "About", path: "/about" },
    // { name: "Resume", path: "/resume" },
    // { name: "Contact", path: "/contact" },
  ];

  return (
    <nav className="flex justify-between items-center py-6 px-6 md:px-12 lg:px-16 bg-white sticky top-0 z-50 border-b border-gray-200">
      <Link href="/" className="text-base md:text-xl font-bold text-[#0d0d0d] hover:text-[#00cbd8] transition-colors">
        Muhammad Pramudito's Portfolio
      </Link>
      <ul className="flex space-x-4 md:space-x-8">
        {navItems.map((item) => (
          <li key={item.name}>
            <Link
              href={item.path}
              className={`text-sm md:text-base font-medium hover:text-[#00cbd8] transition-colors ${
                pathname === item.path ? "text-[#00cbd8] underline underline-offset-4" : "text-[#0d0d0d]"
              }`}
            >
              {item.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}