'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Lock, Mail, User as UserIcon, ArrowRight } from 'lucide-react';

const authSchema = z.object({
  fullName: z.string().trim().max(80).optional(),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.'),
});

type AuthFormValues = z.infer<typeof authSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [serverError, setServerError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(authSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: AuthFormValues) => {
    setServerError(null);
    setInfoMessage(null);
    setSubmitting(true);

    try {
      const supabase = createClient();

      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: values.email,
          password: values.password,
        });
        if (error) {
          setServerError(error.message);
          return;
        }
        router.push('/');
        router.refresh();
      } else {
        const displayName = values.fullName?.trim() || values.email.split('@')[0];
        const { data, error } = await supabase.auth.signUp({
          email: values.email,
          password: values.password,
          options: {
            data: { full_name: displayName },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) {
          setServerError(error.message);
          return;
        }

        if (data.session) {
          router.push('/');
          router.refresh();
        } else {
          setInfoMessage(
            'Your invitation link has been sent. Please confirm your email to enter The Lounge.'
          );
        }
      }
    } catch {
      setServerError('Unable to complete authentication. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen-ios w-full bg-aurel-bg text-aurel-ink flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-8">
        {/* Editorial Brand Header */}
        <div className="text-center space-y-2">
          <p className="text-[10px] uppercase tracking-luxury text-aurel-gold">
            Private Membership Access
          </p>
          <h1 className="font-serif text-4xl tracking-luxury text-aurel-ink">
            AUREL
          </h1>
          <p className="text-xs text-aurel-muted">
            Discipline, beautifully rewarded.
          </p>
        </div>

        {/* Auth Card */}
        <div className="aurel-card rounded-editorial p-6 sm:p-8 shadow-aurel-card space-y-6">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-aurel-bg border border-aurel-border">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setServerError(null);
                setInfoMessage(null);
              }}
              className={`py-2 rounded-lg text-xs uppercase tracking-editorial transition ${
                mode === 'signin'
                  ? 'bg-aurel-elevated text-aurel-gold font-medium border border-aurel-border'
                  : 'text-aurel-muted hover:text-aurel-ink'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setServerError(null);
                setInfoMessage(null);
              }}
              className={`py-2 rounded-lg text-xs uppercase tracking-editorial transition ${
                mode === 'signup'
                  ? 'bg-aurel-elevated text-aurel-gold font-medium border border-aurel-border'
                  : 'text-aurel-muted hover:text-aurel-ink'
              }`}
            >
              Enroll
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="fullName"
                  className="text-[10px] uppercase tracking-editorial text-aurel-gold flex items-center gap-1.5"
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>Full Name</span>
                </label>
                <input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Your name on The Black Card"
                  {...register('fullName')}
                  className="w-full rounded-xl bg-aurel-bg border border-aurel-border px-3.5 py-2.5 text-sm text-aurel-ink placeholder:text-aurel-muted/60 focus:outline-none focus:border-aurel-gold"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-[10px] uppercase tracking-editorial text-aurel-gold flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email Address</span>
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="member@aurel.club"
                {...register('email')}
                className="w-full rounded-xl bg-aurel-bg border border-aurel-border px-3.5 py-2.5 text-sm text-aurel-ink placeholder:text-aurel-muted/60 focus:outline-none focus:border-aurel-gold"
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="text-[10px] uppercase tracking-editorial text-aurel-gold flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Password</span>
              </label>
              <input
                id="password"
                type="password"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                placeholder="Minimum 8 characters"
                {...register('password')}
                className="w-full rounded-xl bg-aurel-bg border border-aurel-border px-3.5 py-2.5 text-sm text-aurel-ink placeholder:text-aurel-muted/60 focus:outline-none focus:border-aurel-gold"
              />
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-aurel-ink"
              >
                {serverError}
              </div>
            )}

            {infoMessage && (
              <div
                role="status"
                className="rounded-xl border border-aurel-gold/40 bg-aurel-gold/10 px-3.5 py-2.5 text-xs text-aurel-ink"
              >
                {infoMessage}
              </div>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="w-full gap-2 mt-2"
            >
              <span>
                {submitting
                  ? 'Verifying…'
                  : mode === 'signin'
                  ? 'Enter The Lounge'
                  : 'Create Membership'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>
        </div>

        <p className="text-center text-[11px] text-aurel-muted">
          Earn through discipline. Spend on your taste. Build your collection.
        </p>
      </div>
    </div>
  );
}
