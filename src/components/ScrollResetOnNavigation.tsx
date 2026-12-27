"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { resetScrollTop } from "@/lib/scroll";

export default function ScrollResetOnNavigation() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const prevPathRef = useRef<string | null>(null);

  useEffect(() => {
    const searchKey = searchParams?.toString() || "";
    const isSamePathWithHash =
      prevPathRef.current === pathname &&
      typeof window !== "undefined" &&
      Boolean(window.location.hash);

    prevPathRef.current = pathname;

    if (!isSamePathWithHash) {
      resetScrollTop();
    } else if (!searchKey && prevPathRef.current !== pathname) {
      resetScrollTop();
    }
  }, [pathname, searchParams]);

  return null;
}
