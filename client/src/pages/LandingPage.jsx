import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Droplets,
  MapPin,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import api from '../api/client';
import Navbar from '../components/layout/Navbar';
import { ErrorState, SkeletonCard } from '../components/ui/States';

export default function LandingPage() {
  const {
    data: zones = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['public-zones'],
    queryFn: async () => {
      const res = await api.get('/zones');
      return res.data.data || [];
    },
  });

  return (
    <div className="min-h-screen bg-[#F6FAFC] dark:bg-slate-950">
      <Navbar />

      {/* Hero with animated water-wave SVG */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0B3C5D] via-[#0E5178] to-[#1FB6C1] text-white">
        <div className="mx-auto max-w-7xl px-4 pb-24 pt-16 sm:px-6 lg:pb-28 lg:pt-20">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="max-w-3xl"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide backdrop-blur-sm">
              <ShieldCheck className="h-4 w-4 text-[#8CE9F0]" />
              Bengaluru Transparent Water Tanker Platform
            </span>
            <h1 className="mt-5 font-heading text-3xl font-extrabold leading-tight sm:text-5xl">
              Book Verified Water Tankers at Official BWSSB-Capped Prices.
            </h1>
            <p className="mt-4 text-base text-sky-100 sm:text-lg">
              Compare verified Bangalore suppliers in under 2 minutes, check lab water-quality
              reports, lock your price at booking, and report overcharging directly to ward
              officials.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/search"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#0B3C5D] shadow-lg transition-transform hover:scale-[1.02]"
              >
                Find Tankers Near You
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/20"
              >
                Try Demo Roles
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Animated Water Wave SVG */}
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 overflow-hidden leading-none">
          <svg
            viewBox="0 0 1440 100"
            className="animate-wave-slow h-14 w-[108%] sm:h-20"
            preserveAspectRatio="none"
          >
            <path
              className="fill-[#F6FAFC] dark:fill-slate-950"
              d="M0,48 C240,95 480,5 720,48 C960,92 1200,15 1440,56 L1440,100 L0,100 Z"
            />
          </svg>
        </div>
      </section>

      {/* Three-Pillar Marketplace & Regulatory Value */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: CheckCircle2,
              title: 'Price Cap Transparency',
              desc: 'Every tanker listing is automatically flagged green, amber, or red against official BWSSB ward caps. Your booking price is locked.',
            },
            {
              icon: Droplets,
              title: 'Water Source & Lab Reports',
              desc: 'Inspect Cauvery treated, Borewell, or Tertiary-treated lab reports uploaded by suppliers. Reports older than 30 days show an Expired tag.',
            },
            {
              icon: BarChart3,
              title: 'Live Regulatory Oversight',
              desc: 'Ward officials monitor demand hotspots on a live map, resolve complaints, and suspend repeat price-cap violators.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF6FB] text-[#0B3C5D] dark:bg-cyan-950/60 dark:text-[#1FB6C1]">
                  <Icon className="h-6 w-6" />
                </div>
                <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Bangalore Official Zone Price Caps */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
              Official Bangalore Zone Price Caps
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Live maximum fair-price benchmarks enforced across key Bengaluru wards.
            </p>
          </div>
          <Link
            to="/search"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B3C5D] hover:underline dark:text-[#1FB6C1]"
          >
            <MapPin className="h-4 w-4" />
            Explore suppliers by zone
          </Link>
        </div>

        {isLoading ? (
          <SkeletonCard count={4} />
        ) : isError ? (
          <ErrorState message="Could not load Bangalore zone price caps." onRetry={refetch} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {zones.map((zone) => (
              <Link
                key={zone._id}
                to={`/search?zone=${zone._id}`}
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#1FB6C1] hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-heading text-base font-bold text-slate-900 group-hover:text-[#0B3C5D] dark:text-white dark:group-hover:text-[#1FB6C1]">
                      {zone.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{zone.ward}</p>
                  </div>
                  <Truck className="h-4 w-4 text-[#1FB6C1]" />
                </div>
                <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {zone.priceCaps?.map((cap) => (
                    <div
                      key={cap.capacityLitres}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="text-slate-600 dark:text-slate-400">
                        {cap.capacityLitres.toLocaleString()} L Tanker
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Cap ₹{cap.maxPrice.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
