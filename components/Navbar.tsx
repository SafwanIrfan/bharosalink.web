'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

interface NavbarProps {
  /** Optional max-width container class (defaults to max-w-5xl). */
  maxWidthClass?: string;
  /** Optional subtle pill badge next to the brand name. */
  brandBadge?: string;
  /** Optional center content (e.g., Role Switcher on /deal/[id]). */
  centerSlot?: ReactNode;
  /** Optional right-side actions or links. */
  rightSlot?: ReactNode;
}

/**
 * Shared sticky top navigation bar with the BharosaLink logo and wordmark.
 */
export function Navbar({
  maxWidthClass = 'max-w-5xl',
  brandBadge,
  centerSlot,
  rightSlot,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0E0F0E]/85 backdrop-blur-md">
      <div
        className={`mx-auto flex ${maxWidthClass} flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:h-16 sm:flex-nowrap sm:px-6 sm:py-0`}
      >
        <Link
          href="/"
          className="flex shrink-0 items-center gap-1 text-sm font-semibold tracking-tight text-[#F3F5F3] sm:text-base"
        >
          <Image
            src="/logo.png"
            alt="BharosaLink logo"
            width={40}
            height={40}
            priority
            className="h-10 w-10 shrink-0 object-contain"
          />
          <span className="font-display -ml-0.5">BharosaLink</span>
          {brandBadge && (
            <span className="hidden md:inline-block rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-normal text-[#8F9890]">
              {brandBadge}
            </span>
          )}
        </Link>

        {centerSlot}

        {rightSlot && (
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            {rightSlot}
          </div>
        )}
      </div>
    </header>
  );
}

