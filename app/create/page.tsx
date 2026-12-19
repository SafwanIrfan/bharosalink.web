'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ImageIcon,
  Lock,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { DELIVERY_WINDOWS, PRESET_ITEM_PHOTOS } from '@/lib/presets';
import { createDeal } from '@/lib/storage';
import {
  calculateProtectionFee,
  Deal,
  formatPkr,
} from '@/lib/types';

export default function CreateDealPage() {
  const [title, setTitle] = useState('');
  const [priceInput, setPriceInput] = useState('4500');
  const [deliveryWindow, setDeliveryWindow] = useState<string>('3 days');
  const [sellerHandle, setSellerHandle] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    PRESET_ITEM_PHOTOS[0].id
  );
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [createdDeal, setCreatedDeal] = useState<Deal | null>(null);
  const [copied, setCopied] = useState(false);

  const parsedPrice = Number(priceInput);
  const validPrice =
    Number.isFinite(parsedPrice) && parsedPrice > 0 ? Math.round(parsedPrice) : 0;
  const protectionFee = calculateProtectionFee(validPrice);
  const totalLocked = validPrice + protectionFee;

  const activePhotoUrl =
    customImageUrl.trim() ||
    PRESET_ITEM_PHOTOS.find((p) => p.id === selectedPresetId)?.url ||
    PRESET_ITEM_PHOTOS[0].url;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Please enter an item name.');
      return;
    }
    if (validPrice <= 0) {
      setError('Please enter a valid price in PKR.');
      return;
    }
    if (!sellerHandle.trim()) {
      setError('Please enter your seller handle (e.g., @sara.finds.khi).');
      return;
    }

    const deal = createDeal({
      title: title.trim(),
      pricePkr: validPrice,
      deliveryWindow,
      sellerHandle: sellerHandle.trim(),
      imageUrl: activePhotoUrl,
    });

    setCreatedDeal(deal);
  }

  function getShareUrl(dealId: string): string {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/deal/${dealId}`;
    }
    return `/deal/${dealId}`;
  }

  async function handleCopyLink() {
    if (!createdDeal) return;
    const url = getShareUrl(createdDeal.id);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }

  function handleCreateAnother() {
    setCreatedDeal(null);
    setTitle('');
    setPriceInput('4500');
    setDeliveryWindow('3 days');
    setSellerHandle('');
    setCustomImageUrl('');
    setSelectedPresetId(PRESET_ITEM_PHOTOS[0].id);
    setCopied(false);
    setError(null);
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-[#0E0F0E] text-[#F3F5F3]">
      <Navbar
        maxWidthClass="max-w-2xl"
        rightSlot={
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8F9890] transition-colors hover:text-[#F3F5F3]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to home</span>
          </Link>
        }
      />

      {/* Main Centered Card */}
      <main className="relative flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 h-[280px] w-[480px] max-w-full rounded-full bg-[#2F6B47]/12 blur-[110px]"
        />

        <div className="relative mx-auto max-w-xl">
          <AnimatePresence mode="wait">
            {!createdDeal ? (
              <motion.div
                key="create-form"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-white/[0.08] bg-[#151715] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_40px_-20px_rgba(0,0,0,0.7)] sm:p-8"
              >
                <div className="mb-6">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[#F3F5F3]">
                    Create a Protected Link
                  </h1>
                  <p className="mt-1 text-sm text-[#8F9890]">
                    Generate a secure payment link to share with your buyer in
                    DMs.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Item Name */}
                  <div>
                    <label
                      htmlFor="item-title"
                      className="block text-sm font-medium text-[#F3F5F3]"
                    >
                      Item Name
                    </label>
                    <input
                      id="item-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Vintage Denim Jacket"
                      className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-[#0E0F0E] px-3.5 py-2.5 text-sm text-[#F3F5F3] placeholder:text-[#8F9890]/60 transition-colors focus:border-[#8FAE8E] focus:outline-none"
                    />
                  </div>

                  {/* Price in PKR */}
                  <div>
                    <label
                      htmlFor="item-price"
                      className="block text-sm font-medium text-[#F3F5F3]"
                    >
                      Price (PKR)
                    </label>
                    <div className="relative mt-1.5">
                      <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-mono text-xs font-medium text-[#8F9890]">
                        Rs
                      </span>
                      <input
                        id="item-price"
                        type="number"
                        min={1}
                        step={1}
                        value={priceInput}
                        onChange={(e) => setPriceInput(e.target.value)}
                        placeholder="4500"
                        className="w-full rounded-xl border border-white/[0.1] bg-[#0E0F0E] py-2.5 pr-3.5 pl-10 font-mono text-sm tabular-nums text-[#F3F5F3] placeholder:text-[#8F9890]/60 transition-colors focus:border-[#8FAE8E] focus:outline-none"
                      />
                    </div>

                    {/* Live Fee Breakdown */}
                    <motion.div
                      layout
                      transition={{ duration: 0.2 }}
                      className="mt-3 rounded-xl border border-white/[0.08] bg-[#0E0F0E]/80 p-3.5"
                    >
                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between text-[#8F9890]">
                          <span>Item Price</span>
                          <span className="font-mono font-medium tabular-nums text-[#F3F5F3]">
                            {formatPkr(validPrice)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[#8F9890]">
                          <span>2% Protection Fee</span>
                          <span className="font-mono font-medium tabular-nums text-[#F3F5F3]">
                            {formatPkr(protectionFee)}
                          </span>
                        </div>
                        <div className="my-1 border-t border-dashed border-white/[0.12] pt-2 flex items-center justify-between text-sm font-semibold text-[#F3F5F3]">
                          <span className="flex items-center gap-1.5">
                            <Lock className="h-3.5 w-3.5 text-[#8FAE8E]" />
                            Total Held Securely
                          </span>
                          <span className="font-mono tabular-nums text-[#8FAE8E]">
                            {formatPkr(totalLocked)}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  </div>

                  {/* Delivery Window */}
                  <div>
                    <span className="block text-sm font-medium text-[#F3F5F3]">
                      Delivery Window
                    </span>
                    <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {DELIVERY_WINDOWS.map((win) => {
                        const active = deliveryWindow === win;
                        return (
                          <button
                            key={win}
                            type="button"
                            onClick={() => setDeliveryWindow(win)}
                            className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all active:scale-[0.98] ${
                              active
                                ? 'border-[#8FAE8E]/40 bg-[#2F6B47] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)]'
                                : 'border-white/[0.08] bg-[#0E0F0E] text-[#8F9890] hover:border-white/[0.18] hover:text-[#F3F5F3]'
                            }`}
                          >
                            {win}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Seller Handle */}
                  <div>
                    <label
                      htmlFor="seller-handle"
                      className="block text-sm font-medium text-[#F3F5F3]"
                    >
                      Seller Handle
                    </label>
                    <input
                      id="seller-handle"
                      type="text"
                      value={sellerHandle}
                      onChange={(e) => setSellerHandle(e.target.value)}
                      placeholder="e.g., @sara.finds.khi"
                      className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-[#0E0F0E] px-3.5 py-2.5 text-sm text-[#F3F5F3] placeholder:text-[#8F9890]/60 transition-colors focus:border-[#8FAE8E] focus:outline-none"
                    />
                  </div>

                  {/* Item Photo Picker */}
                  <div>
                    <span className="block text-sm font-medium text-[#F3F5F3]">
                      Item Photo
                    </span>
                    <p className="mt-0.5 text-xs text-[#8F9890]">
                      Pick a sample thumbnail or paste a custom image URL.
                    </p>

                    <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {PRESET_ITEM_PHOTOS.map((preset) => {
                        const isSelected =
                          !customImageUrl.trim() &&
                          selectedPresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setSelectedPresetId(preset.id);
                              setCustomImageUrl('');
                            }}
                            className={`group relative overflow-hidden rounded-xl border text-left transition-all active:scale-[0.98] ${
                              isSelected
                                ? 'border-[#8FAE8E] ring-2 ring-[#2F6B47]/60'
                                : 'border-white/[0.08] hover:border-white/[0.2]'
                            }`}
                          >
                            <div className="aspect-[4/3] w-full bg-[#0E0F0E]">
                              <img
                                src={preset.url}
                                alt={preset.label}
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="bg-[#0E0F0E] px-2 py-1.5 text-[11px] font-medium text-[#F3F5F3] truncate">
                              {preset.label}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="relative mt-2.5">
                      <ImageIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8F9890]" />
                      <input
                        type="url"
                        value={customImageUrl}
                        onChange={(e) => setCustomImageUrl(e.target.value)}
                        placeholder="Optional: paste custom image URL (https://...)"
                        className="w-full rounded-xl border border-white/[0.1] bg-[#0E0F0E] py-2 pr-3.5 pl-9 text-xs text-[#F3F5F3] placeholder:text-[#8F9890]/60 transition-colors focus:border-[#8FAE8E] focus:outline-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="rounded-xl border border-[#E05A47]/30 bg-[#E05A47]/10 px-3.5 py-2.5 text-xs font-medium text-[#E05A47]">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F6B47] px-5 py-3 text-sm font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#3A8257] active:scale-[0.98]"
                  >
                    <span>Generate Protected Link</span>
                    <ArrowRight className="h-4 w-4 text-white/90" />
                  </button>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="link-ready"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-white/[0.08] bg-[#151715] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_40px_-20px_rgba(0,0,0,0.7)] sm:p-8"
              >
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#8FAE8E]/30 bg-[#2F6B47]/20 px-3 py-1 text-xs font-medium text-[#8FAE8E]">
                  <Check className="h-3.5 w-3.5" />
                  <span>Protected Link Ready</span>
                </div>

                <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#F3F5F3]">
                  {createdDeal.title}
                </h2>
                <p className="mt-1 text-sm text-[#8F9890]">
                  Share this link in DMs. Buyer will lock{' '}
                  <span className="font-mono font-semibold tabular-nums text-[#F3F5F3]">
                    {formatPkr(createdDeal.totalLockedPkr)}
                  </span>{' '}
                  safely before you ship.
                </p>

                {/* Generated URL Box */}
                <div className="mt-6 flex flex-col gap-2 rounded-xl border border-white/[0.08] bg-[#0E0F0E] p-3 sm:flex-row sm:items-center sm:justify-between">
                  <code className="truncate font-mono text-xs text-[#F3F5F3]">
                    {getShareUrl(createdDeal.id)}
                  </code>

                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all active:scale-[0.98] ${
                      copied
                        ? 'border-[#8FAE8E]/40 bg-[#2F6B47]/25 text-[#8FAE8E]'
                        : 'border-white/[0.1] bg-[#151715] text-[#F3F5F3] hover:border-white/[0.2] hover:bg-white/[0.06]'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#8F9890]" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Deal Summary */}
                <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-white/[0.08] bg-[#0E0F0E]/60 p-3.5 text-xs">
                  <div>
                    <div className="text-[#8F9890]">Seller</div>
                    <div className="mt-0.5 font-medium text-[#F3F5F3] truncate">
                      {createdDeal.seller.handle}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8F9890]">Delivery</div>
                    <div className="mt-0.5 font-medium text-[#F3F5F3]">
                      {createdDeal.deliveryWindow}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8F9890]">Total Held</div>
                    <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#8FAE8E]">
                      {formatPkr(createdDeal.totalLockedPkr)}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                  <Link
                    href={`/deal/${createdDeal.id}`}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#2F6B47] px-5 py-3 text-sm font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#3A8257] active:scale-[0.98]"
                  >
                    <span>Open Deal Page</span>
                    <ArrowRight className="h-4 w-4 text-white/90" />
                  </Link>

                  <button
                    type="button"
                    onClick={handleCreateAnother}
                    className="inline-flex items-center justify-center rounded-xl border border-white/[0.1] bg-[#0E0F0E] px-4 py-3 text-sm font-medium text-[#F3F5F3] transition-all hover:border-white/[0.2] hover:bg-white/[0.06] active:scale-[0.98]"
                  >
                    Create Another
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
