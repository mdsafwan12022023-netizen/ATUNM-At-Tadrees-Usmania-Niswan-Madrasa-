import React from 'react';
import { motion } from 'motion/react';
import { InstitutionInfo } from '../types/erp';

interface Props {
  institution: InstitutionInfo;
}

export const MadrasaLogoMark: React.FC<{ logoDataUrl?: string; size?: number; className?: string }> = ({
  logoDataUrl,
  size = 64,
  className = '',
}) => {
  const src = logoDataUrl && logoDataUrl.trim() ? logoDataUrl : '/madrasa-logo.png';
  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-full bg-white/95 p-0.5 flex items-center justify-center overflow-hidden shadow-sm border border-slate-200/80 dark:border-slate-700/70 ${className}`}
    >
      <img
        src={src}
        alt="At-Tadrees Usmania Niswan Madrasa Logo"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain"
      />
    </div>
  );
};

export const SplashScreen: React.FC<Props> = ({ institution }) => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 text-white px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.84 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative flex flex-col items-center text-center max-w-md"
      >
        <div className="relative mb-6">
          <div className="absolute -inset-4 rounded-full bg-teal-500/20 blur-xl" />
          <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={96} className="relative" />
        </div>

        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4 }}
          className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
        >
          {institution.nameBn}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.4 }}
          className="mt-1.5 text-sm text-teal-200 font-medium"
        >
          {institution.nameEn}
        </motion.p>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35, duration: 0.4 }}
          className="mt-4 text-xs tracking-wide text-slate-300"
        >
          AT-TADREES USMANIA NISWAN MADRASA MANAGEMENT ERP
        </motion.p>

        <div className="mt-8 w-44 h-1 rounded-full bg-white/15 overflow-hidden">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
            className="h-full w-1/2 bg-gradient-to-r from-teal-400 to-amber-300 rounded-full"
          />
        </div>
      </motion.div>
    </div>
  );
};
