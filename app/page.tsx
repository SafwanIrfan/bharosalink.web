'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Navbar } from '@/components/Navbar';

const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

const HOW_IT_WORKS_STEPS = [
  {
    title: '1. Seller sends one link',
    body: 'Put in the item name, price, and delivery time. Share the link in the chat. No app download or login.',
  },
  {
    title: '2. Buyer locks the money',
    body: "The buyer pays upfront, but the money doesn't go to the seller yet. It stays held safely until the parcel arrives.",
  },
  {
    title: '3. Paid on delivery (or frozen on issue)',
    body: 'The buyer receives the order and taps confirm to release the payout. If something is wrong, they report it and the money stays frozen.',
  },
];

export default function LandingPage() {
  function scrollToHowItWorks(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    document
      .getElementById('how-it-works')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-[#0E0F0E] text-[#F3F5F3] overflow-x-hidden">
      <Navbar
        rightSlot={
          <>
            <a
              href="#how-it-works"
              onClick={scrollToHowItWorks}
              className="text-sm font-medium text-[#8F9890] transition-colors hover:text-[#F3F5F3]"
            >
              How it works
            </a>

            <Link
              href="/create"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#151715] px-3.5 py-2 text-sm font-medium text-[#F3F5F3] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] transition-all hover:border-white/[0.18] hover:bg-white/[0.06] active:scale-[0.98]"
            >
              <span>Create Link</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#8FAE8E]" />
            </Link>
          </>
        }
      />

      {/* Main Content */}
      <main className="relative flex-1">
        {/* Subtle Dot Grid + Forest Radial Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[560px] vault-dot-grid opacity-[0.03]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 h-[360px] w-[640px] max-w-full rounded-full bg-[#2F6B47]/15 blur-[120px]"
        />

        <section className="relative mx-auto max-w-5xl px-4 pt-14 pb-20 sm:px-6 sm:pt-20 sm:pb-24">
          {/* Hero */}
          <div className="mx-auto max-w-2xl text-center">
            <motion.h1
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0}
              className="font-display text-4xl font-bold tracking-tight text-[#F3F5F3] sm:text-5xl sm:leading-[1.08]"
            >
              Buy &amp; sell in DMs without getting scammed.
            </motion.h1>

            <motion.p
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0.16}
              className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[#8F9890] sm:text-lg"
            >
              One protected checkout link. Payment locks until delivery. Zero
              app downloads.
            </motion.p>

            {/* CTAs */}
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0.24}
              className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
            >
              <Link
                href="/deal/demo-jacket"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F6B47] px-6 py-3.5 text-sm font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_12px_30px_-10px_rgba(47,107,71,0.55)] transition-all hover:bg-[#3A8257] active:scale-[0.98] sm:w-auto"
              >
                <span>Try Live Demo</span>
                <ArrowRight className="h-4 w-4 text-white/90" />
              </Link>

              <Link
                href="/create"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#151715] px-6 py-3.5 text-sm font-medium text-[#F3F5F3] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] transition-all hover:border-white/[0.18] hover:bg-white/[0.06] active:scale-[0.98] sm:w-auto"
              >
                <span>Create a Protected Link</span>
              </Link>
            </motion.div>
          </div>

          {/* How It Works Section */}
          <motion.section
            id="how-it-works"
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            custom={0.1}
            className="mx-auto mt-20 max-w-4xl scroll-mt-24"
          >
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F3F5F3] sm:text-3xl">
                What is BharosaLink?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#8F9890] sm:text-base">
                Buying and selling in Instagram, WhatsApp, or Facebook DMs is
                risky. Buyers don&apos;t want to send advance payment to a
                stranger, and sellers lose money on fake Cash-on-Delivery
                orders. BharosaLink sits in the middle as a single protected
                link.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((item, idx) => (
                <motion.div
                  key={item.title}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.2 }}
                  custom={0.12 + idx * 0.08}
                  className="rounded-2xl border border-white/[0.08] bg-[#151715] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] transition-colors hover:border-white/[0.15]"
                >
                  <h3 className="font-display text-sm font-semibold tracking-tight text-[#F3F5F3]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#8F9890] sm:text-sm sm:leading-relaxed">
                    {item.body}
                  </p>
                </motion.div>
              ))}
            </div>

            <p className="mt-6 text-center text-xs leading-relaxed text-[#8F9890]">
              Simulated trust layer built for Banao Express — designed to connect
              directly with Raast, JazzCash, EasyPaisa, cards, or courier COD.
            </p>
          </motion.section>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-[#0E0F0E] py-6">
        <div className="mx-auto max-w-5xl px-4 text-center text-xs text-[#8F9890] sm:px-6">
          Simulated trust layer built for Banao Express — designed to connect
          directly with Raast, JazzCash, EasyPaisa, cards, or courier COD.
        </div>
      </footer>
    </div>
  );
}
