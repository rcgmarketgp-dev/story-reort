import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Calendar, CheckSquare, Layers, Sparkles } from 'lucide-react';
import { DEMO_IMAGES } from '../types/storyflow';
import { StoryMedia } from './StoryMedia';

interface SignedOutScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice?: string | null;
}

export const SignedOutScreen: React.FC<SignedOutScreenProps> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  return (
    <div className="min-h-screen bg-[#0B0D14] text-[#F5F7FF] flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="flex items-center justify-between gap-8 px-6 md:px-10 py-5 border-b border-white/[0.06]">
        <span className="text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
          StoryFlow
        </span>
        <span className="hidden md:block text-sm text-[#9299AD] whitespace-nowrap">
          استودیوی مدیریت استوری اینستاگرام · ویژه گروه تجاری رضایی (RCG)
        </span>
        <button
          type="button"
          onClick={onSignIn}
          disabled={isSigningIn}
          className="rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {isSigningIn ? 'در حال اتصال...' : 'ورود به استودیو'}
        </button>
      </header>

      {/* Main split showcase */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-6 md:px-10 py-10 md:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 space-y-6"
        >
          <p className="text-sm text-[#35D6C5] font-medium">
            استودیو بصری مدیریت استوری
          </p>
          <h1
            className="text-3xl md:text-4xl font-bold leading-[1.3] text-[#F5F7FF]"
            style={{ textWrap: 'balance' }}
          >
            طراحی، برنامه‌ریزی و انتشار استوری در یک میز کار گرافیکی
          </h1>

          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="group inline-flex items-center justify-center gap-3 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#1F1F1F] shadow-lg hover:bg-[#F5F7FF] transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{isSigningIn ? 'در حال اتصال...' : 'ورود با گوگل'}</span>
              <ArrowLeft className="h-4 w-4 text-[#536DFF] transition-transform group-hover:-translate-x-0.5" />
            </button>

            {notice && (
              <p className="text-xs text-[#FF6B7A] pt-1">{notice}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-5 border-t border-white/[0.07] text-sm">
            <div className="flex items-center gap-2 text-[#F5F7FF]">
              <Layers className="h-4 w-4 text-[#536DFF] shrink-0" />
              <span>پوشه‌های تصویری</span>
            </div>
            <div className="flex items-center gap-2 text-[#F5F7FF]">
              <Calendar className="h-4 w-4 text-[#35D6C5] shrink-0" />
              <span>تقویم شمسی</span>
            </div>
            <div className="flex items-center gap-2 text-[#F5F7FF]">
              <Sparkles className="h-4 w-4 text-[#8A5CFF] shrink-0" />
              <span>استودیو AI</span>
            </div>
            <div className="flex items-center gap-2 text-[#F5F7FF]">
              <CheckSquare className="h-4 w-4 text-[#35D6C5] shrink-0" />
              <span>Google Tasks</span>
            </div>
          </div>
        </motion.div>

        {/* Rich 9:16 visual mosaic showcase */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 grid grid-cols-3 gap-4 items-center"
        >
          <div className="story-aspect overflow-hidden rounded-2xl border border-white/10 shadow-2xl translate-y-4">
            <StoryMedia
              src={DEMO_IMAGES.cnc}
              alt="برش لیزر CNC صنعتی"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="story-aspect overflow-hidden rounded-2xl border border-[#536DFF]/45 shadow-2xl -translate-y-4">
            <StoryMedia
              src={DEMO_IMAGES.excavator}
              alt="بیل مکانیکی هیدرولیک سنگین"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="story-aspect overflow-hidden rounded-2xl border border-white/10 shadow-2xl translate-y-6">
            <StoryMedia
              src={DEMO_IMAGES.generator}
              alt="دیزل ژنراتور صنعتی"
              className="h-full w-full object-cover"
            />
          </div>
        </motion.div>
      </main>
    </div>
  );
};
