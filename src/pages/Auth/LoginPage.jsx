import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Shield,
  Layers,
  UserCheck,
  ShieldCheck,
  Sparkles,
  Check,
} from 'lucide-react';
import loginVideo from '../../assets/login-bg.mp4';
import { InputField } from '../../components/common/InputField';
import { Button } from '../../components/common/Button';
import { useApp } from '../../context/AppContext';

export const LoginPage = () => {
  const navigate = useNavigate();
  const { login, addToast, supabaseConfigured } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [isAutoFilled, setIsAutoFilled] = useState(false);
  const [isSplit, setIsSplit] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  // Cinematic full-screen video intro -> smooth, measured slide to half-screen split
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsSplit(true);
    }, 1400);
    return () => clearTimeout(timer);
  }, []);

  const handleAutoFill = () => {
    setEmail('superadmin@notechhvac.com');
    setPassword('Test@123');
    setErrors({});
    setIsAutoFilled(true);
    addToast('Super Admin credentials auto-filled', 'success', 2500);
  };

  const validateLogin = () => {
    const nextErrors = {};
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail) {
      nextErrors.email = 'Please enter your email address.';
    } else if (/\s/.test(trimmedEmail)) {
      nextErrors.email = 'Email address cannot contain spaces.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!password || !password.trim()) {
      nextErrors.password = 'Password cannot be empty or spaces only.';
    } else if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    } else if (password.length > 128) {
      nextErrors.password = 'Password must be 128 characters or fewer.';
    }

    setErrors(nextErrors);
    return { valid: Object.keys(nextErrors).length === 0, trimmedEmail };
  };

  // Form submission handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    const { valid, trimmedEmail } = validateLogin();
    if (!valid) return;

    setIsSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
      addToast('Successfully logged in.', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      const raw = err?.message || '';
      const lower = raw.toLowerCase();
      const friendly = lower.includes('invalid login credentials')
        ? 'Incorrect email or password. Please try again.'
        : lower.includes('email not confirmed')
        ? 'Please confirm your email address before signing in.'
        : lower.includes('too many requests')
        ? 'Too many sign-in attempts. Please wait a moment and try again.'
        : raw || 'Unable to sign in. Please check your credentials and try again.';
      addToast(friendly, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-white dark:bg-[#0E1013] text-[#121417] dark:text-[#E4E7EB] font-sans antialiased overflow-x-hidden">
      {/* ========================================================= */}
      {/* LEFT SECTION: Ambient Industrial Video & Ops Hero          */}
      {/* Starts full-screen, then measuredly glides to 50% split    */}
      {/* ========================================================= */}
      <div
        onClick={() => { if (!isSplit) setIsSplit(true); }}
        className={`
          bg-[#121417] text-white p-8 sm:p-12 lg:p-16 xl:p-20 flex flex-col justify-between relative overflow-hidden lg:flex-shrink-0
          transition-all duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)]
          ${isSplit 
            ? 'w-full lg:w-1/2 min-h-[500px] lg:min-h-screen' 
            : 'w-full lg:w-full min-h-screen cursor-pointer'}
        `}
      >
        {/* Ambient Industrial Video Background - Scaled to crop out baked-in video text */}
        <video
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover scale-[1.32] origin-bottom pointer-events-none select-none"
        >
          <source src={loginVideo} type="video/mp4" />
          <source src="/login-bg.mp4" type="video/mp4" />
        </video>

        {/* Ambient Directional Contrast Protection - Keeps video bright while ensuring 100% text legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-black/10 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30 pointer-events-none" />

        {/* Top: Brand Logo (matching Sidebar) */}
        <div className="relative z-10 flex items-center">
          <svg
            viewBox="0 0 320 78"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-11 sm:h-12 w-auto flex-shrink-0 select-none drop-shadow-lg"
            aria-label="No-Tech HVAC Systems"
          >
            {/* N */}
            <path d="M10 8H24L45 33.5V8H57V46H43L22 20.5V46H10V8Z" fill="#FFFFFF" />
            {/* Orange slash on N */}
            <polygon points="23.5,27 23.5,46 33,46 33,38.5" fill="#D14924" />
            {/* O */}
            <path
              d="M72 8H103C107.4 8 111 11.6 111 16V38C111 42.4 107.4 46 103 46H72C67.6 46 64 42.4 64 38V16C64 11.6 67.6 8 72 8ZM76 18V36H99V18H76Z"
              fill="#FFFFFF"
            />
            {/* T */}
            <path d="M117 8H161V18H145V46H133V18H117V8Z" fill="#FFFFFF" />
            {/* E */}
            <path d="M167 8H206V18H179V22.5H199V31.5H179V36H206V46H167V8Z" fill="#FFFFFF" />
            {/* C */}
            <path
              d="M220 8H253V18H224V36H253V46H220C215.6 46 212 42.4 212 38V16C212 11.6 215.6 8 220 8Z"
              fill="#FFFFFF"
            />
            {/* H */}
            <path d="M260 8H272V22H292V8H304V46H292V32H272V46H260V8Z" fill="#FFFFFF" />
            {/* TM */}
            <text
              x="307"
              y="14"
              fill="#CBD5E1"
              fontSize="7.5"
              fontWeight="600"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              TM
            </text>
            {/* Flanking lines + HVAC SYSTEMS */}
            <line x1="10" y1="57" x2="72" y2="57" stroke="#64748B" strokeWidth="1.5" />
            <text
              x="157"
              y="60.5"
              textAnchor="middle"
              fill="#E2E8F0"
              fontSize="10.5"
              fontWeight="700"
              letterSpacing="4.5"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              HVAC SYSTEMS
            </text>
            <line x1="242" y1="57" x2="304" y2="57" stroke="#64748B" strokeWidth="1.5" />
            {/* ENGINEERED FOR SIMPLICITY. */}
            <text
              x="157"
              y="73.5"
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="7.5"
              fontWeight="500"
              letterSpacing="3.4"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              ENGINEERED FOR SIMPLICITY.
            </text>
          </svg>
        </div>

        {/* Middle: Headline, Value Proposition, and Concise Capability Grid */}
        <div className="relative z-10 my-auto mx-auto w-full py-10 lg:py-0 max-w-xl text-center">
          <h1 className="font-sans text-3xl sm:text-4xl lg:text-[44px] font-bold text-white tracking-[-0.03em] leading-[1.12] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] drop-shadow-[0_6px_20px_rgba(0,0,0,0.85)]">
            Operations &amp; <span className="bg-gradient-to-r from-[#D8E6AF] via-[#9CB35F] to-[#889C55] bg-clip-text text-transparent">Production Control</span>
          </h1>

          <p className="mt-3.5 mx-auto text-sm sm:text-base text-[#E2E6D5] font-normal leading-relaxed max-w-lg tracking-[-0.01em] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
            Real-time assembly telemetry, contractor dispatch, and certified compliance.
          </p>

          {/* 3 Core Highlights - Clean Unified Engineering Spec-Shelf */}
          <div className="mt-8 mx-auto border border-white/15 bg-black/40 backdrop-blur-md rounded-2xl p-4 sm:p-5 shadow-2xl grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-0 max-w-xl">
            <div className="sm:pr-5">
              <div className="flex items-center justify-center gap-2">
                <Layers className="w-3.5 h-3.5 text-[#9CB35F]" />
                <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#9CB35F]">01 &middot; Production</span>
              </div>
              <div className="font-sans text-sm sm:text-base font-bold text-white tracking-tight mt-1.5 drop-shadow-md">
                Batch Tracking
              </div>
              <div className="text-xs text-[#CCD4BE] mt-0.5 leading-snug drop-shadow-sm">
                Reservation lifecycle
              </div>
            </div>

            <div className="sm:border-l sm:border-white/15 sm:px-5">
              <div className="flex items-center justify-center gap-2">
                <UserCheck className="w-3.5 h-3.5 text-[#9CB35F]" />
                <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#9CB35F]">02 &middot; Network</span>
              </div>
              <div className="font-sans text-sm sm:text-base font-bold text-white tracking-tight mt-1.5 drop-shadow-md">
                Contractors
              </div>
              <div className="text-xs text-[#CCD4BE] mt-0.5 leading-snug drop-shadow-sm">
                Dispatch &amp; approvals
              </div>
            </div>

            <div className="sm:border-l sm:border-white/15 sm:pl-5">
              <div className="flex items-center justify-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#9CB35F]" />
                <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#9CB35F]">03 &middot; Integrity</span>
              </div>
              <div className="font-sans text-sm sm:text-base font-bold text-white tracking-tight mt-1.5 drop-shadow-md">
                QC Standards
              </div>
              <div className="text-xs text-[#CCD4BE] mt-0.5 leading-snug drop-shadow-sm">
                Zero-loss compliance
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* RIGHT SECTION: Super Admin Sign-In Form                   */}
      {/* Full-bleed pure white side, measuredly slides in from rgt */}
      {/* ========================================================= */}
      <div
        className={`
          flex flex-col items-center justify-center min-h-screen bg-white dark:bg-[#1A1D21] lg:flex-shrink-0
          transition-all duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)]
          ${isSplit
            ? 'w-full lg:w-1/2 px-6 sm:px-12 lg:px-16 xl:px-20 py-12 opacity-100 translate-x-0'
            : 'w-full lg:w-0 max-h-0 lg:max-h-none p-0 lg:p-0 opacity-0 translate-x-12 overflow-hidden pointer-events-none'}
        `}
      >
        <div
          className={`w-full max-w-[400px] my-auto transition-all duration-[1100ms] delay-400 ${
            isSplit ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
          }`}
        >
          {/* Heading & Subhead (matching Dashboard PageHeader font & colors) */}
          <div className="text-center">
            <h2 className="text-2xl sm:text-[30px] font-extrabold text-[#121417] dark:text-white tracking-tight leading-tight">
              Sign in to the dashboard
            </h2>
            <p className="text-xs sm:text-sm text-[#6D6E71] dark:text-[#8D8E92] font-normal mt-2">
              Enter your credentials to continue.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4 sm:space-y-5">
            {/* Work Email Field */}
            <InputField
              label="Work email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="name@notechhvac.com"
              error={errors.email}
              leftElement={
                <Mail className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              }
            />

            {/* Password Field */}
            <InputField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="Enter your password"
              error={errors.password}
              leftElement={
                <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              }
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer outline-none"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />

            {/* Keep Signed In & Forgot Password */}
            <div className="flex items-center justify-between pt-0.5 text-xs sm:text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-[#A4A77E] focus:ring-[#A4A77E] accent-[#A4A77E] cursor-pointer"
                />
                <span className="font-medium">Keep me signed in</span>
              </label>

              <button
                type="button"
                onClick={() =>
                  addToast('For security, password resets require contacting Super Admin.', 'info')
                }
                className="font-semibold text-slate-800 dark:text-slate-200 hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            {/* Sign In Primary Action Button */}
            <Button
              type="submit"
              size="lg"
              loading={isSubmitting}
              className="w-full mt-2"
            >
              <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
              {!isSubmitting && <ArrowRight className="w-4 h-4" />}
            </Button>
          </form>

          {/* Bottom Security Divider */}
          <div className="mt-8 flex items-center gap-3 text-xs font-medium text-slate-400 dark:text-slate-500">
            <div className="flex-1 h-px bg-slate-200 dark:bg-white/10" />
            <span>Administrators Only</span>
            <div className="flex-1 h-px bg-slate-200 dark:bg-white/10" />
          </div>

          {/* Quick Auto-Fill Button */}
          <div className="mt-3.5 flex justify-center">
            <button
              type="button"
              onClick={handleAutoFill}
              className="inline-flex items-center gap-1.5 py-1 px-3 rounded-full border border-[#7E8056]/45 bg-[#7E8056]/10 hover:bg-[#7E8056] hover:text-white hover:border-[#7E8056] dark:bg-[#7E8056]/15 dark:border-[#A4A77E]/40 text-[11px] font-semibold text-[#4E5034] dark:text-[#D5D8BA] transition-all cursor-pointer"
            >
              {isAutoFilled ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Auto-Filled</span>
                </>
              ) : (
                <span>Auto-Fill Credentials</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
