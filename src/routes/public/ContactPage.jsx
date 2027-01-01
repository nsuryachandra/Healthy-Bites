import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { ConfigBanner } from '@/components/shared/ConfigBanner';
import { useToast } from '@/components/shared/ToastProvider';
import { usePublicBusinessSettings } from '@/hooks/useBusinessData';
import { getApiUrl } from '@/services/apiService';
import { contactSchema } from '@/utils/validation';
import { AmbientAura } from '@/components/shared/MotionPrimitives';
import { toUserFriendlyError } from '@/lib/supabase';

export function ContactPage() {
  const { data: settings } = usePublicBusinessSettings();
  const toast = useToast();
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', email: '', phone: '', subject: '', message: '' },
  });

  const onSubmit = async (values) => {
    try {
      const res = await fetch(getApiUrl('/api/support'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 503) {
        toast.info(
          'Support backend not configured',
          'Connect Supabase server credentials to store contact inquiries.'
        );
        return;
      }
      if (!res.ok) {
        throw new Error(body?.error || 'Could not send message right now.');
      }
      setSubmitted(true);
      reset();
      toast.success('Message received', 'Thank you for reaching out to Healthy Bites.');
    } catch (err) {
      toast.error('Could not send message', toUserFriendlyError(err));
    }
  };

  return (
      <div className="relative overflow-x-clip">
        <AmbientAura className="max-h-[420px]" />
        <div className="relative z-10 mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      <PageMeta
        title="Contact"
        description="Contact Healthy Bites for subscription questions, delivery locations, or account assistance."
      />

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <span className="text-xs font-bold tracking-[0.14em] text-forest uppercase dark:text-accent">
            Get in Touch
          </span>
          <h1 className="font-display text-3xl font-extrabold text-ink sm:text-4xl">
            Contact Healthy Bites
          </h1>
          <p className="text-sm leading-relaxed text-ink-secondary">
            Have questions about ingredients, service locations, delivery schedules, or your UPI
            verification? Send a message here.
          </p>

          <div className="space-y-4 pt-2">
            {[
              {
                icon: Mail,
                label: 'Support email',
                value: settings?.support_email || 'Awaiting owner configuration in Admin Settings',
              },
              {
                icon: Phone,
                label: 'Support phone',
                value: settings?.support_phone || 'Awaiting owner configuration in Admin Settings',
              },
              {
                icon: MapPin,
                label: 'Service locations',
                value: settings?.service_locations || 'Awaiting owner confirmation in Admin Settings',
              },
            ].map((row) => (
              <Card key={row.label} variant="soft" className="flex items-start gap-3.5 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-tint text-forest dark:text-accent">
                  <row.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink-muted">{row.label}</p>
                  <p className="mt-0.5 text-sm font-medium text-ink">{row.value}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7">
          <ConfigBanner className="mb-5" compact />
          <Card variant="clay" className="p-6 sm:p-8">
            {submitted ? (
              <div className="py-10 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-forest dark:text-accent" />
                <h2 className="mt-4 font-display text-2xl font-bold text-ink">Message sent</h2>
                <p className="mt-2 text-sm text-ink-secondary">
                  Your inquiry has been saved for the Healthy Bites team.
                </p>
                <Button className="mt-6" variant="outline" onClick={() => setSubmitted(false)}>
                  Send another message
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Full name"
                    required
                    placeholder="Your name"
                    error={errors.name?.message}
                    {...register('name')}
                  />
                  <Input
                    label="Email address"
                    type="email"
                    required
                    placeholder="you@example.com"
                    error={errors.email?.message}
                    {...register('email')}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Phone (optional)"
                    type="tel"
                    placeholder="10-digit mobile number"
                    error={errors.phone?.message}
                    {...register('phone')}
                  />
                  <Input
                    label="Subject"
                    required
                    placeholder="Subscription question"
                    error={errors.subject?.message}
                    {...register('subject')}
                  />
                </div>
                <Textarea
                  label="Message"
                  required
                  rows={5}
                  placeholder="How can we help?"
                  error={errors.message?.message}
                  {...register('message')}
                />
                <Button type="submit" size="lg" loading={isSubmitting} className="w-full sm:w-auto">
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Send message
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
      </div>
    </div>
  );
}
