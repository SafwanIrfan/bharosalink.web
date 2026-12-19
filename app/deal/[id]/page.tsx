'use client';

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  FileText,
  Lock,
  Package,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  COURIER_OPTIONS,
  DISPUTE_REASONS,
  SAMPLE_ISSUE_IMAGE,
  SAMPLE_RECEIPT_IMAGE,
} from '@/lib/presets';
import { DEMO_DEAL_ID } from '@/lib/seed';
import { Navbar } from '@/components/Navbar';
import {
  confirmDelivery,
  getDealById,
  lockPayment,
  markDispatched,
  reportDispute,
  resetDemoDeal,
} from '@/lib/storage';
import { AuditLogEntry, Deal, DealStatus, formatPkr, UserRole } from '@/lib/types';

interface StepConfig {
  key: 'awaiting_payment' | 'payment_locked' | 'dispatched' | 'resolution';
  label: string;
}

const STEPPER_STEPS: StepConfig[] = [
  { key: 'awaiting_payment', label: '1. Awaiting Payment' },
  { key: 'payment_locked', label: '2. Payment Locked (Held)' },
  { key: 'dispatched', label: '3. Dispatched' },
  { key: 'resolution', label: '4. Completed' },
];

const TOUR_STEPS = [
  {
    title: '1. Seller shares one link',
    copy: 'Instead of risky advance payments in DMs, Sara creates this protected link and sends it to Ali.',
  },
  {
    title: '2. Buyer locks the money',
    copy: "Ali pays Rs 4,590 upfront, but Sara can't touch it yet. Both sides are now protected.",
  },
  {
    title: '3. Seller ships with proof',
    copy: 'Sara sees the funds are safely held, ships via courier, and attaches the dispatch receipt.',
  },
  {
    title: '4. Buyer checks the parcel',
    copy: 'When it arrives, Ali taps Confirm to release the payout—or Report Issue to freeze the money.',
  },
  {
    title: '5. Paid & trust score updated',
    copy: "Funds are released, Sara's completed deal count updates, and every action is logged below.",
  },
] as const;

function formatAuditMessage(entry: AuditLogEntry, deal: Deal): string {
  switch (entry.action) {
    case 'created':
      return 'Seller created protected link';
    case 'payment_locked':
      return 'Buyer locked funds safely';
    case 'dispatched':
      return `Seller dispatched order via ${deal.dispatchProof?.courier ?? 'courier'}`;
    case 'completed':
      return 'Buyer released funds • Payout complete';
    case 'disputed':
      return 'Buyer reported issue • Funds frozen';
    default:
      return entry.message;
  }
}

function getStepIndex(status: DealStatus): number {
  switch (status) {
    case 'awaiting_payment':
      return 0;
    case 'payment_locked':
      return 1;
    case 'dispatched':
      return 2;
    case 'completed':
    case 'disputed':
      return 3;
  }
}

function getStatusBadge(status: DealStatus) {
  switch (status) {
    case 'awaiting_payment':
      return {
        label: 'Awaiting Payment',
        className: 'border-[#D97706]/35 bg-[#D97706]/15 text-[#F59E0B]',
        dotClass: 'bg-[#D97706]',
      };
    case 'payment_locked':
      return {
        label: 'Payment Locked',
        className: 'border-[#8FAE8E]/30 bg-[#2F6B47]/25 text-[#8FAE8E]',
        dotClass: 'bg-[#8FAE8E]',
      };
    case 'dispatched':
      return {
        label: 'Dispatched',
        className: 'border-[#8FAE8E]/30 bg-[#2F6B47]/25 text-[#8FAE8E]',
        dotClass: 'bg-[#8FAE8E]',
      };
    case 'completed':
      return {
        label: 'Completed',
        className: 'border-[#8FAE8E]/35 bg-[#2F6B47]/30 text-[#8FAE8E]',
        dotClass: 'bg-[#8FAE8E]',
      };
    case 'disputed':
      return {
        label: 'Disputed • Frozen',
        className: 'border-[#E05A47]/35 bg-[#E05A47]/15 text-[#E05A47]',
        dotClass: 'bg-[#E05A47]',
      };
  }
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function DealPageSkeleton() {
  return (
    <div className="min-h-screen bg-[#0E0F0E] text-[#F3F5F3]">
      <Navbar maxWidthClass="max-w-3xl" />
      <div className="mx-auto max-w-2xl px-4 py-8 space-y-5">
        <div className="h-20 rounded-2xl border border-white/[0.08] bg-[#151715] animate-pulse" />
        <div className="h-64 rounded-2xl border border-white/[0.08] bg-[#151715] animate-pulse" />
      </div>
    </div>
  );
}

export default function LiveDealPage() {
  return (
    <Suspense fallback={<DealPageSkeleton />}>
      <LiveDealContent />
    </Suspense>
  );
}

const emptySubscribe = () => () => {};

function LiveDealContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const dealId = params?.id ?? '';

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [dealOverride, setDealOverride] = useState<{
    id: string;
    deal: Deal | null;
  } | null>(null);
  const deal = !mounted
    ? null
    : dealOverride?.id === dealId
      ? dealOverride.deal
      : dealId
        ? getDealById(dealId)
        : null;

  function setDeal(updated: Deal | null) {
    setDealOverride({ id: dealId, deal: updated });
  }

  const [role, setRole] = useState<UserRole>(
    dealId === DEMO_DEAL_ID ? 'seller' : 'buyer'
  );
  const [copied, setCopied] = useState(false);

  // Guided Tour state & refs
  const [tourOpen, setTourOpen] = useState(dealId === DEMO_DEAL_ID);
  const [tourStep, setTourStep] = useState(0);
  const actionTourRef = useRef<HTMLDivElement>(null);
  const timelineTourRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mounted || !tourOpen) return;
    const timer = window.setTimeout(() => {
      const target =
        tourStep < 4 ? actionTourRef.current : timelineTourRef.current;
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [mounted, tourOpen, tourStep]);

  // Seller dispatch form state
  const [courier, setCourier] = useState<string>(COURIER_OPTIONS[0]);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [dispatchError, setDispatchError] = useState<string | null>(null);

  // Buyer dispute form state
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeReason, setDisputeReason] = useState<string>(DISPUTE_REASONS[0]);
  const [disputeNote, setDisputeNote] = useState('');
  const [disputePhotoUrl, setDisputePhotoUrl] = useState('');

  async function handleCopyLink() {
    if (typeof window === 'undefined' || !deal) return;
    const url = `${window.location.origin}/deal/${deal.id}`;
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

  function handleResetDemo() {
    const fresh = resetDemoDeal();
    setDispatchError(null);
    setTrackingNumber('');
    setReceiptUrl('');
    setShowDisputeForm(false);
    setDisputeNote('');
    setDisputePhotoUrl('');
    setRole('buyer');

    if (dealId === DEMO_DEAL_ID) {
      setDeal(fresh);
    } else {
      router.push(`/deal/${DEMO_DEAL_ID}`);
    }
  }

  function handleOpenTour() {
    if (dealId === DEMO_DEAL_ID) {
      const fresh = resetDemoDeal();
      setDeal(fresh);
      setShowDisputeForm(false);
      setRole('seller');
      setTourStep(0);
      setTourOpen(true);
    } else {
      resetDemoDeal();
      router.push(`/deal/${DEMO_DEAL_ID}`);
    }
  }

  function handleTourNext() {
    if (!deal) return;

    if (tourStep === 0) {
      setRole('buyer');
      setTourStep(1);
      return;
    }

    if (tourStep === 1) {
      if (deal.status === 'awaiting_payment') {
        const updated = lockPayment(deal.id);
        if (updated) setDeal(updated);
      }
      setRole('seller');
      setTourStep(2);
      return;
    }

    if (tourStep === 2) {
      if (deal.status === 'payment_locked') {
        const updated = markDispatched(deal.id, {
          courier: 'TCS',
          trackingNumber: 'TCS-7791-4820-9312',
          receiptImageUrl: SAMPLE_RECEIPT_IMAGE,
        });
        if (updated) setDeal(updated);
      }
      setRole('buyer');
      setTourStep(3);
      return;
    }

    if (tourStep === 3) {
      if (deal.status === 'dispatched') {
        const updated = confirmDelivery(deal.id);
        if (updated) setDeal(updated);
      }
      setRole('buyer');
      setTourStep(4);
    }
  }

  function handleTourReplay() {
    const fresh = resetDemoDeal();
    setDispatchError(null);
    setTrackingNumber('');
    setReceiptUrl('');
    setShowDisputeForm(false);
    setDisputeNote('');
    setDisputePhotoUrl('');
    setRole('seller');
    setTourStep(0);
    setTourOpen(true);
    if (dealId === DEMO_DEAL_ID) {
      setDeal(fresh);
    }
  }

  function handleLockPayment() {
    if (!deal) return;
    const updated = lockPayment(deal.id);
    if (updated) setDeal(updated);
  }

  function handleUseSampleReceipt() {
    setReceiptUrl(SAMPLE_RECEIPT_IMAGE);
    if (!trackingNumber.trim()) {
      setTrackingNumber('TCS-7791-4820-9312');
    }
    setDispatchError(null);
  }

  function handleDispatchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!deal) return;
    if (!trackingNumber.trim()) {
      setDispatchError('Please enter a courier tracking number.');
      return;
    }

    const updated = markDispatched(deal.id, {
      courier,
      trackingNumber: trackingNumber.trim(),
      receiptImageUrl: receiptUrl.trim() || SAMPLE_RECEIPT_IMAGE,
    });
    if (updated) {
      setDeal(updated);
      setDispatchError(null);
    }
  }

  function handleConfirmDelivery() {
    if (!deal) return;
    const updated = confirmDelivery(deal.id);
    if (updated) setDeal(updated);
  }

  function handleDisputeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!deal) return;
    const fullReason = disputeNote.trim()
      ? `${disputeReason}: ${disputeNote.trim()}`
      : disputeReason;

    const updated = reportDispute(deal.id, {
      reason: fullReason,
      evidenceImageUrl: disputePhotoUrl.trim() || undefined,
    });
    if (updated) {
      setDeal(updated);
      setShowDisputeForm(false);
    }
  }

  // SSR / pre-mount skeleton to guarantee zero hydration mismatches
  if (!mounted) {
    return <DealPageSkeleton />;
  }

  // Missing / unknown deal ID state
  if (!deal) {
    return (
      <div className="min-h-screen flex flex-col bg-[#0E0F0E] text-[#F3F5F3]">
        <Navbar
          maxWidthClass="max-w-2xl"
          rightSlot={
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8F9890] hover:text-[#F3F5F3]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to home</span>
            </Link>
          }
        />

        <main className="flex flex-1 items-center justify-center px-4 py-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#151715] p-8 text-center shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.1] bg-[#0E0F0E] text-[#8F9890]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <h1 className="mt-4 font-display text-xl font-bold tracking-tight text-[#F3F5F3]">
              Deal not found
            </h1>
            <p className="mt-1.5 text-sm text-[#8F9890]">
              No protected deal exists for{' '}
              <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-xs text-[#F3F5F3]">
                {dealId}
              </code>{' '}
              in this browser&apos;s storage.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                href="/deal/demo-jacket"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2F6B47] px-5 py-2.5 text-sm font-medium text-white transition-all hover:bg-[#3A8257] active:scale-[0.98]"
              >
                <span>Open Live Demo</span>
              </Link>
              <Link
                href="/create"
                className="inline-flex items-center justify-center rounded-xl border border-white/[0.1] bg-[#0E0F0E] px-5 py-2.5 text-sm font-medium text-[#F3F5F3] transition-all hover:border-white/[0.2] hover:bg-white/[0.04] active:scale-[0.98]"
              >
                Create a Protected Link
              </Link>
            </div>
          </motion.div>
        </main>
      </div>
    );
  }

  const activeStep = getStepIndex(deal.status);
  const badge = getStatusBadge(deal.status);
  const isDisputed = deal.status === 'disputed';

  function renderTourCard() {
    return (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.22 }}
        role="dialog"
        aria-label="Guided Demo Tour"
        className="relative mb-3 rounded-2xl border border-[#8FAE8E]/45 bg-[#0E0F0E]/95 p-4 shadow-[inset_0_1px_0_0_rgba(143,174,142,0.22),0_18px_36px_-14px_rgba(47,107,71,0.55)] backdrop-blur-md"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={tourStep}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.18 }}
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-md border border-[#8FAE8E]/35 bg-[#2F6B47]/30 px-2 py-0.5 font-mono text-[11px] font-medium text-[#8FAE8E] tabular-nums">
                  STEP 0{tourStep + 1} / 0{TOUR_STEPS.length}
                </span>
                <span className="text-[11px] font-medium text-[#8FAE8E]">
                  Action Below ↓
                </span>
              </div>

              <h2 className="mt-1.5 font-display text-sm font-bold tracking-tight text-[#F3F5F3]">
                {TOUR_STEPS[tourStep].title}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#8F9890]">
                {TOUR_STEPS[tourStep].copy}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {tourStep < TOUR_STEPS.length - 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setTourOpen(false)}
                    className="rounded-xl border border-white/[0.1] bg-[#151715] px-3 py-2 text-xs font-medium text-[#8F9890] transition-all hover:border-white/[0.2] hover:text-[#F3F5F3] active:scale-[0.98]"
                  >
                    I&apos;ll try myself
                  </button>
                  <button
                    type="button"
                    onClick={handleTourNext}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F6B47] px-4 py-2 text-xs font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#3A8257] active:scale-[0.98]"
                  >
                    <span>Next</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleTourReplay}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#151715] px-3 py-2 text-xs font-medium text-[#F3F5F3] transition-all hover:border-white/[0.2] hover:bg-white/[0.06] active:scale-[0.98]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#8FAE8E]" />
                    <span>Reset &amp; Replay</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTourOpen(false)}
                    className="rounded-xl bg-[#2F6B47] px-4 py-2 text-xs font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#3A8257] active:scale-[0.98]"
                  >
                    Explore Myself
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.div>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-[#0E0F0E] text-[#F3F5F3]">
      <Navbar
        maxWidthClass="max-w-3xl"
        brandBadge="Protected Link Demo • Role Switcher"
        centerSlot={
          <div
            role="tablist"
            aria-label="Demo Role Switcher"
            className="order-3 flex w-full items-center rounded-xl border border-white/10 bg-white/[0.04] p-1 backdrop-blur-md sm:order-none sm:w-auto"
          >
            {(['seller', 'buyer'] as const).map((r) => {
              const active = role === r;
              return (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRole(r)}
                  className={`relative flex-1 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors sm:flex-none ${
                    active
                      ? 'text-white'
                      : 'text-[#8F9890] hover:text-[#F3F5F3]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="role-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#2F6B47] shadow-[0_0_16px_rgba(47,107,71,0.65),inset_0_1px_0_0_rgba(255,255,255,0.2)]"
                    />
                  )}
                  <span className="relative z-10">
                    {r === 'seller' ? 'Seller View' : 'Buyer View'}
                  </span>
                </button>
              );
            })}
          </div>
        }
        rightSlot={
          <>
            <button
              type="button"
              onClick={handleOpenTour}
              className={`inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all active:scale-[0.98] ${
                tourOpen
                  ? 'border-[#8FAE8E]/40 bg-[#2F6B47]/25 text-[#8FAE8E]'
                  : 'border-white/[0.1] bg-[#151715] text-[#F3F5F3] hover:border-white/[0.2] hover:bg-white/[0.06]'
              }`}
            >
              <Compass className="h-3.5 w-3.5 text-[#8FAE8E]" />
              <span className="sm:hidden">Tour</span>
              <span className="hidden sm:inline">Guided Tour</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all active:scale-[0.98] ${
                copied
                  ? 'border-[#8FAE8E]/40 bg-[#2F6B47]/25 text-[#8FAE8E]'
                  : 'border-white/[0.1] bg-[#151715] text-[#F3F5F3] hover:border-white/[0.2] hover:bg-white/[0.06]'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#8F9890]" />
                  <span className="sm:hidden">Copy</span>
                  <span className="hidden sm:inline">Copy Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset demo-jacket to Awaiting Payment"
              className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#151715] px-2.5 py-1.5 text-xs font-medium text-[#F3F5F3] transition-all hover:border-white/[0.2] hover:bg-white/[0.06] active:scale-[0.98]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#8F9890]" />
              <span className="sm:hidden">Reset</span>
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
          </>
        }
      />

      {/* Main Content */}
      <main className="relative mx-auto w-full max-w-2xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 h-[260px] w-[480px] max-w-full rounded-full bg-[#2F6B47]/12 blur-[110px]"
        />

        {/* Status Progress Stepper */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative rounded-2xl border border-white/[0.08] bg-[#151715] p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] sm:p-5"
        >
          <div className="grid grid-cols-4 gap-2">
            {STEPPER_STEPS.map((step, idx) => {
              const isLast = idx === 3;
              const label =
                isLast && isDisputed ? '4. Disputed / Frozen' : step.label;
              const isDone = idx < activeStep;
              const isCurrent = idx === activeStep;

              let barClass = 'bg-white/[0.1]';
              let textClass = 'text-[#8F9890]/60';

              if (isDone) {
                barClass = 'bg-[#2F6B47]';
                textClass = 'text-[#8FAE8E]';
              } else if (isCurrent) {
                if (isDisputed) {
                  barClass = 'bg-[#E05A47]';
                  textClass = 'text-[#E05A47] font-semibold';
                } else if (deal.status === 'awaiting_payment') {
                  barClass = 'bg-[#D97706]';
                  textClass = 'text-[#F59E0B] font-semibold';
                } else {
                  barClass = 'bg-[#8FAE8E]';
                  textClass = 'text-[#8FAE8E] font-semibold';
                }
              }

              return (
                <div key={step.key} className="space-y-2">
                  <div
                    className={`h-1.5 w-full rounded-full transition-colors duration-300 ${barClass}`}
                  />
                  <div className={`text-[11px] leading-tight sm:text-xs ${textClass}`}>
                    {label}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* Main Deal Card */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#151715] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_44px_-20px_rgba(0,0,0,0.75)]"
        >
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-5 py-3.5 sm:px-6">
            <span className="font-mono text-xs text-[#8F9890]">
              /deal/{deal.id}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium ${badge.className}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`} />
              <span>{badge.label}</span>
            </span>
          </div>

          {/* Item + Seller Info */}
          <div className="p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="h-24 w-full shrink-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E0F0E] sm:h-24 sm:w-32">
                <img
                  src={deal.imageUrl}
                  alt={deal.title}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="min-w-0 flex-1">
                <h1 className="font-display text-xl font-bold tracking-tight text-[#F3F5F3]">
                  {deal.title}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8F9890]">
                  <span className="font-medium text-[#F3F5F3]">
                    {deal.seller.handle}
                  </span>
                  <span>•</span>
                  <span>Delivery: {deal.deliveryWindow}</span>
                </div>

                {/* Seller Trust Badge */}
                <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0E0F0E] px-2.5 py-1 text-xs text-[#8F9890]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#8FAE8E]" />
                  <span>
                    <strong className="font-semibold text-[#F3F5F3]">
                      {deal.seller.displayName}
                    </strong>{' '}
                    •{' '}
                    <span className="font-mono tabular-nums text-[#8FAE8E]">
                      {deal.seller.completedDeals}
                    </span>{' '}
                    completed deals •{' '}
                    <span className="font-mono tabular-nums">
                      {deal.seller.disputesCount}
                    </span>{' '}
                    disputes
                  </span>
                </div>
              </div>
            </div>

            {/* Price Breakdown */}
            <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0E0F0E]/80 p-4">
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#8F9890]">
                  <span>Item Price</span>
                  <span className="font-mono font-medium tabular-nums text-[#F3F5F3]">
                    {formatPkr(deal.pricePkr)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#8F9890]">
                  <span>Protection Fee</span>
                  <span className="font-mono font-medium tabular-nums text-[#F3F5F3]">
                    {formatPkr(deal.protectionFeePkr)}
                  </span>
                </div>
                <div className="my-1.5 border-t border-dashed border-white/[0.12] pt-2.5 flex items-center justify-between text-sm font-semibold text-[#F3F5F3]">
                  <span className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[#8FAE8E]" />
                    Total Held Securely
                  </span>
                  <span className="font-mono tabular-nums text-base text-[#8FAE8E]">
                    {formatPkr(deal.totalLockedPkr)}
                  </span>
                </div>
              </div>
            </div>

            {/* Contextual Action Panel */}
            <div
              ref={actionTourRef}
              className={`mt-5 scroll-mt-24 transition-all duration-300 ${
                tourOpen && tourStep < 4
                  ? 'rounded-2xl ring-2 ring-[#8FAE8E]/60 bg-[#0E0F0E]/40 p-3 -mx-1 shadow-[0_0_32px_-8px_rgba(143,174,142,0.35)]'
                  : ''
              }`}
            >
              <AnimatePresence>
                {tourOpen && tourStep < 4 && renderTourCard()}
              </AnimatePresence>
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${deal.status}-${role}-${showDisputeForm ? 'dispute' : 'main'}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                >
                  {/* 1. AWAITING PAYMENT */}
                  {deal.status === 'awaiting_payment' && role === 'buyer' && (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={handleLockPayment}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F6B47] px-5 py-3.5 text-sm font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_10px_24px_-8px_rgba(47,107,71,0.5)] transition-all hover:bg-[#3A8257] active:scale-[0.98]"
                      >
                        <Lock className="h-4 w-4" />
                        <span>
                          Lock{' '}
                          <span className="font-mono tabular-nums">
                            {formatPkr(deal.totalLockedPkr)}
                          </span>{' '}
                          Safely
                        </span>
                      </button>
                      <p className="text-center text-xs text-[#8F9890]">
                        Simulated payment lock — funds stay held safely until
                        you confirm delivery.
                      </p>
                    </div>
                  )}

                  {deal.status === 'awaiting_payment' && role === 'seller' && (
                    <div className="rounded-xl border border-[#D97706]/30 bg-[#D97706]/10 p-4">
                      <div className="flex items-start gap-3">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                        <div className="flex-1">
                          <h3 className="text-sm font-semibold text-[#F3F5F3]">
                            Waiting for buyer to lock payment
                          </h3>
                          <p className="mt-0.5 text-xs text-[#8F9890]">
                            Share this link with your buyer in DMs. Do not ship
                            until payment is locked.
                          </p>
                          <button
                            type="button"
                            onClick={handleCopyLink}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0E0F0E] px-3 py-1.5 text-xs font-medium text-[#F3F5F3] transition-all hover:border-white/[0.22] hover:bg-white/[0.06] active:scale-[0.98]"
                          >
                            {copied ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#8FAE8E]" />
                                <span className="text-[#8FAE8E]">Link Copied!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5 text-[#8F9890]" />
                                <span>Copy Link for Buyer</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2. PAYMENT LOCKED */}
                  {deal.status === 'payment_locked' && role === 'buyer' && (
                    <div className="rounded-xl border border-[#8FAE8E]/25 bg-[#2F6B47]/15 p-4">
                      <div className="flex items-start gap-3">
                        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#8FAE8E]" />
                        <div>
                          <h3 className="text-sm font-semibold text-[#F3F5F3]">
                            Funds safely held. Waiting for seller to ship.
                          </h3>
                          <p className="mt-0.5 text-xs text-[#8F9890]">
                            {deal.seller.handle} will attach courier tracking
                            proof before dispatch.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {deal.status === 'payment_locked' && role === 'seller' && (
                    <form
                      onSubmit={handleDispatchSubmit}
                      className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0E0F0E]/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#F3F5F3]">
                          <Truck className="h-4 w-4 text-[#8FAE8E]" />
                          <span>Ship &amp; Attach Dispatch Proof</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleUseSampleReceipt}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-[#151715] px-2.5 py-1 text-[11px] font-medium text-[#8FAE8E] transition-all hover:border-white/[0.22] hover:bg-white/[0.06] active:scale-[0.98]"
                        >
                          <FileText className="h-3 w-3" />
                          <span>Use Sample Receipt</span>
                        </button>
                      </div>

                      {/* Courier Pills */}
                      <div>
                        <span className="block text-xs font-medium text-[#8F9890]">
                          Courier Service
                        </span>
                        <div className="mt-1.5 grid grid-cols-4 gap-2">
                          {COURIER_OPTIONS.map((c) => {
                            const active = courier === c;
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setCourier(c)}
                                className={`rounded-lg border py-1.5 text-xs font-medium transition-all ${
                                  active
                                    ? 'border-[#8FAE8E]/40 bg-[#2F6B47] text-white'
                                    : 'border-white/[0.08] bg-[#151715] text-[#8F9890] hover:border-white/[0.18] hover:text-[#F3F5F3]'
                                }`}
                              >
                                {c}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Tracking # */}
                      <div>
                        <label
                          htmlFor="tracking-number"
                          className="block text-xs font-medium text-[#8F9890]"
                        >
                          Tracking / CN Number
                        </label>
                        <input
                          id="tracking-number"
                          type="text"
                          value={trackingNumber}
                          onChange={(e) => setTrackingNumber(e.target.value)}
                          placeholder="e.g., TCS-7791-4820-9312"
                          className="mt-1 w-full rounded-xl border border-white/[0.1] bg-[#151715] px-3 py-2 font-mono text-xs text-[#F3F5F3] placeholder:text-[#8F9890]/60 focus:border-[#8FAE8E] focus:outline-none"
                        />
                      </div>

                      {/* Proof Image URL */}
                      <div>
                        <label
                          htmlFor="receipt-url"
                          className="block text-xs font-medium text-[#8F9890]"
                        >
                          Dispatch Receipt Image URL (optional)
                        </label>
                        <input
                          id="receipt-url"
                          type="text"
                          value={receiptUrl}
                          onChange={(e) => setReceiptUrl(e.target.value)}
                          placeholder="Click 'Use Sample Receipt' or paste URL"
                          className="mt-1 w-full rounded-xl border border-white/[0.1] bg-[#151715] px-3 py-2 text-xs text-[#F3F5F3] placeholder:text-[#8F9890]/60 focus:border-[#8FAE8E] focus:outline-none"
                        />
                        {receiptUrl && (
                          <div className="mt-2 overflow-hidden rounded-lg border border-white/[0.1] bg-[#151715]">
                            <img
                              src={receiptUrl}
                              alt="Dispatch receipt preview"
                              className="h-28 w-full object-contain"
                            />
                          </div>
                        )}
                      </div>

                      {dispatchError && (
                        <p className="text-xs font-medium text-[#E05A47]">
                          {dispatchError}
                        </p>
                      )}

                      <button
                        type="submit"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F6B47] px-5 py-3 text-sm font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#3A8257] active:scale-[0.98]"
                      >
                        <Package className="h-4 w-4" />
                        <span>Mark as Dispatched</span>
                      </button>
                    </form>
                  )}

                  {/* 3. DISPATCHED */}
                  {deal.status === 'dispatched' && deal.dispatchProof && (
                    <div className="space-y-4">
                      {/* Dispatch Proof Card */}
                      <div className="rounded-xl border border-white/[0.08] bg-[#0E0F0E]/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#F3F5F3]">
                            Courier: {deal.dispatchProof.courier}
                          </span>
                          <span className="rounded-md border border-white/[0.1] bg-[#151715] px-2 py-0.5 font-mono text-[#8FAE8E]">
                            {deal.dispatchProof.trackingNumber}
                          </span>
                        </div>
                        <div className="mt-3 overflow-hidden rounded-lg border border-white/[0.08] bg-[#151715]">
                          <img
                            src={deal.dispatchProof.receiptImageUrl}
                            alt="Seller dispatch receipt"
                            className="h-36 w-full object-contain"
                          />
                        </div>
                      </div>

                      {role === 'seller' && (
                        <div className="rounded-xl border border-white/[0.08] bg-[#0E0F0E]/60 p-4 text-center text-xs text-[#8F9890]">
                          Waiting for{' '}
                          <strong className="text-[#F3F5F3]">
                            {deal.buyerName}
                          </strong>{' '}
                          to confirm delivery and release funds.
                        </div>
                      )}

                      {role === 'buyer' && !showDisputeForm && (
                        <div className="space-y-2.5">
                          <div className="flex flex-col gap-2.5 sm:flex-row">
                            <button
                              type="button"
                              onClick={handleConfirmDelivery}
                              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#2F6B47] px-4 py-3 text-sm font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] transition-all hover:bg-[#3A8257] active:scale-[0.98]"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              <span>Received &amp; Good (Release Funds)</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setShowDisputeForm(true)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E05A47]/35 bg-[#E05A47]/10 px-4 py-3 text-sm font-medium text-[#E05A47] transition-all hover:bg-[#E05A47]/20 active:scale-[0.98]"
                            >
                              <AlertTriangle className="h-4 w-4" />
                              <span>Report Issue (Freeze Payout)</span>
                            </button>
                          </div>
                          <p className="text-center text-xs text-[#8F9890]">
                            Auto-releases to seller in 72h if no issue is
                            reported.
                          </p>
                        </div>
                      )}

                      {role === 'buyer' && showDisputeForm && (
                        <form
                          onSubmit={handleDisputeSubmit}
                          className="space-y-3.5 rounded-xl border border-[#E05A47]/35 bg-[#E05A47]/10 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#E05A47]">
                              Freeze Payout &amp; Report Issue
                            </span>
                            <button
                              type="button"
                              onClick={() => setDisputePhotoUrl(SAMPLE_ISSUE_IMAGE)}
                              className="rounded-lg border border-[#E05A47]/35 bg-[#151715] px-2.5 py-1 text-[11px] font-medium text-[#E05A47] hover:bg-[#E05A47]/15"
                            >
                              Use Sample Issue Photo
                            </button>
                          </div>

                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {DISPUTE_REASONS.map((reason) => {
                              const active = disputeReason === reason;
                              return (
                                <button
                                  key={reason}
                                  type="button"
                                  onClick={() => setDisputeReason(reason)}
                                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-all ${
                                    active
                                      ? 'border-[#E05A47] bg-[#E05A47] text-white'
                                      : 'border-white/[0.1] bg-[#151715] text-[#F3F5F3] hover:border-[#E05A47]/50'
                                  }`}
                                >
                                  {reason}
                                </button>
                              );
                            })}
                          </div>

                          <input
                            type="text"
                            value={disputeNote}
                            onChange={(e) => setDisputeNote(e.target.value)}
                            placeholder="Optional short note (e.g., Sleeve tear not mentioned)"
                            className="w-full rounded-xl border border-white/[0.1] bg-[#151715] px-3 py-2 text-xs text-[#F3F5F3] placeholder:text-[#8F9890]/60 focus:border-[#E05A47] focus:outline-none"
                          />

                          {disputePhotoUrl && (
                            <div className="overflow-hidden rounded-lg border border-[#E05A47]/35 bg-[#151715]">
                              <img
                                src={disputePhotoUrl}
                                alt="Buyer issue evidence"
                                className="h-28 w-full object-contain"
                              />
                            </div>
                          )}

                          <div className="flex gap-2">
                            <button
                              type="submit"
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E05A47] px-4 py-2.5 text-xs font-medium text-white transition-all hover:bg-[#c94c3a] active:scale-[0.98]"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              <span>Freeze Payout &amp; Submit Dispute</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowDisputeForm(false)}
                              className="rounded-xl border border-white/[0.1] bg-[#151715] px-3.5 py-2.5 text-xs font-medium text-[#F3F5F3] hover:bg-white/[0.06]"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {/* 4. COMPLETED */}
                  {deal.status === 'completed' && (
                    <div className="rounded-xl border border-[#8FAE8E]/30 bg-[#2F6B47]/20 p-4">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#8FAE8E]" />
                        <div>
                          <h3 className="text-sm font-semibold text-[#F3F5F3]">
                            Payout Released —{' '}
                            <span className="font-mono tabular-nums text-[#8FAE8E]">
                              {formatPkr(deal.pricePkr)}
                            </span>{' '}
                            Paid to {deal.seller.handle}
                          </h3>
                          <p className="mt-1 text-xs text-[#8F9890]">
                            Delivery confirmed by {deal.buyerName}. Seller trust
                            score updated to{' '}
                            <strong className="font-mono tabular-nums font-semibold text-[#8FAE8E]">
                              {deal.seller.completedDeals} completed deals
                            </strong>
                            .
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 5. DISPUTED */}
                  {deal.status === 'disputed' && (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-[#E05A47]/35 bg-[#E05A47]/10 p-4">
                        <div className="flex items-start gap-3">
                          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#E05A47]" />
                          <div>
                            <h3 className="text-sm font-semibold text-[#E05A47]">
                              Funds Frozen • Dispute Opened
                            </h3>
                            <p className="mt-0.5 text-xs text-[#F3F5F3]">
                              <span className="font-mono tabular-nums font-medium">
                                {formatPkr(deal.totalLockedPkr)}
                              </span>{' '}
                              remains safely frozen until resolved.
                            </p>
                            <p className="mt-1 text-[11px] text-[#8F9890]">
                              Auto-refunds buyer in 48h if seller doesn&apos;t
                              submit counter-proof.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Side-by-Side Evidence Comparison */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {/* Seller Evidence */}
                        <div className="rounded-xl border border-white/[0.08] bg-[#0E0F0E]/80 p-3.5">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8F9890]">
                            Seller Dispatch Proof
                          </div>
                          {deal.dispatchProof ? (
                            <div className="mt-2 space-y-2">
                              <div className="text-xs font-medium text-[#F3F5F3]">
                                {deal.dispatchProof.courier} •{' '}
                                <span className="font-mono text-[#8FAE8E]">
                                  {deal.dispatchProof.trackingNumber}
                                </span>
                              </div>
                              <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#151715]">
                                <img
                                  src={deal.dispatchProof.receiptImageUrl}
                                  alt="Seller dispatch proof"
                                  className="h-32 w-full object-contain"
                                />
                              </div>
                            </div>
                          ) : (
                            <p className="mt-2 text-xs text-[#8F9890]">
                              No dispatch proof recorded.
                            </p>
                          )}
                        </div>

                        {/* Buyer Evidence */}
                        <div className="rounded-xl border border-[#E05A47]/30 bg-[#E05A47]/5 p-3.5">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#E05A47]">
                            Buyer Issue Report
                          </div>
                          {deal.dispute ? (
                            <div className="mt-2 space-y-2">
                              <div className="text-xs font-medium text-[#F3F5F3]">
                                {deal.dispute.reason}
                              </div>
                              {deal.dispute.evidenceImageUrl ? (
                                <div className="overflow-hidden rounded-lg border border-[#E05A47]/30 bg-[#151715]">
                                  <img
                                    src={deal.dispute.evidenceImageUrl}
                                    alt="Buyer issue evidence"
                                    className="h-32 w-full object-contain"
                                  />
                                </div>
                              ) : (
                                <div className="rounded-lg border border-dashed border-[#E05A47]/30 bg-[#151715] p-3 text-[11px] text-[#8F9890]">
                                  No photo attached by buyer.
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className="mt-2 text-xs text-[#8F9890]">
                              No issue details recorded.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </motion.section>

        {/* Live Audit Timeline */}
        <motion.section
          ref={timelineTourRef}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className={`relative scroll-mt-24 rounded-2xl border bg-[#151715] p-5 transition-all duration-300 sm:p-6 ${
            tourOpen && tourStep === 4
              ? 'border-[#8FAE8E]/60 ring-2 ring-[#8FAE8E]/50 shadow-[0_0_32px_-8px_rgba(143,174,142,0.4)]'
              : 'border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]'
          }`}
        >
          <AnimatePresence>
            {tourOpen && tourStep === 4 && renderTourCard()}
          </AnimatePresence>
          <h2 className="font-display text-sm font-semibold tracking-tight text-[#F3F5F3]">
            Activity Timeline
          </h2>
          <div className="mt-4 space-y-4 border-l border-white/[0.1] pl-4">
            {deal.auditLog.map((entry) => {
              const dotColor =
                entry.action === 'disputed'
                  ? 'bg-[#E05A47]'
                  : entry.action === 'completed' || entry.action === 'payment_locked'
                  ? 'bg-[#8FAE8E]'
                  : 'bg-[#8F9890]';

              return (
                <div key={entry.id} className="relative">
                  <span
                    className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[#151715] ${dotColor}`}
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-[#F3F5F3]">
                      {formatAuditMessage(entry, deal)}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#8F9890]">
                      {formatTime(entry.timestamp)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8F9890]">
                    {entry.actorName}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.section>
      </main>
    </div>
  );
}
