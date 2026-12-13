import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Headphones, LogOut, Mail } from 'lucide-react';
import { usePulseStore } from '../store/usePulseStore';

interface OnboardingChoiceViewProps {
  onCompleted: (mode: 'agent' | 'admin', createdOrgId?: string) => void;
}

export const OnboardingChoiceView: React.FC<OnboardingChoiceViewProps> = ({ onCompleted }) => {
  const { user, invitations, updateProfile, createOrg, logout } = usePulseStore();
  const [step, setStep] = useState<'choose' | 'create_org'>('choose');
  const [orgName, setOrgName] = useState('');
  const [supportEmail, setSupportEmail] = useState(user?.email || '');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('Hello! How can our support team help you today?');
  const [accentColor, setAccentColor] = useState('#2563EB');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pendingInvitesCount = invitations.filter((i) => i.status === 'pending').length;

  const handleSelectAgent = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await updateProfile({ accountMode: 'agent' });
      onCompleted('agent');
    } catch {
      setError('Could not update workspace mode.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const org = await createOrg({
        name: orgName,
        supportEmail,
        websiteUrl,
        welcomeMessage,
        accentColor,
      });
      onCompleted('admin', org.id);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to create organization.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900">PulseDesk</span>
          <div className="flex items-center gap-4 text-sm text-slate-600">
            <span className="truncate max-w-[200px]">{user?.email}</span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        {step === 'choose' ? (
          <div className="max-w-3xl w-full space-y-8">
            <div className="space-y-2">
              <p className="text-sm font-medium text-blue-600">Workspace Setup</p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                How will you use PulseDesk, {user?.name}?
              </h1>
              <p className="text-sm text-slate-600">
                Choose whether you are joining an existing support team as an individual agent or creating a new
                organization to manage tickets and invite agents.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <button
                type="button"
                disabled={submitting}
                onClick={handleSelectAgent}
                className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-xl p-6 transition-colors flex flex-col justify-between gap-6 cursor-pointer group"
              >
                <div className="space-y-4">
                  <div className="w-11 h-11 rounded-lg bg-slate-100 group-hover:bg-blue-50 text-slate-700 group-hover:text-blue-600 flex items-center justify-center transition-colors">
                    <Headphones className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg font-semibold text-slate-900">1. Individual Agent</h2>
                      {pendingInvitesCount > 0 && (
                        <span className="text-xs font-medium text-blue-600 tabular-nums">
                          {pendingInvitesCount} pending {pendingInvitesCount === 1 ? 'invite' : 'invites'}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Invited by an organization admin. View invitations, switch between joined organizations, go
                      online, handle assigned ticket chats, and collaborate with teammates.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm font-medium text-blue-600">
                  <span>Open Agent Interface</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep('create_org')}
                className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-xl p-6 transition-colors flex flex-col justify-between gap-6 cursor-pointer group"
              >
                <div className="space-y-4">
                  <div className="w-11 h-11 rounded-lg bg-slate-100 group-hover:bg-blue-50 text-slate-700 group-hover:text-blue-600 flex items-center justify-center transition-colors">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-lg font-semibold text-slate-900">2. Create Organization</h2>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Administer your support workspace. Invite and manage agents, assign incoming tickets, track
                      analytics and CSAT, and embed the live chat widget on your site.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm font-medium text-blue-600">
                  <span>Configure Organization</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setStep('choose')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to role selection</span>
              </button>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Organization Details</h1>
              <p className="text-sm text-slate-600">
                Set up your organization profile and live chat widget defaults.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
            )}

            <form onSubmit={handleCreateOrg} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Organization Name</label>
                <input
                  type="text"
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Acme Cloud Support"
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Support Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    placeholder="support@company.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Website URL <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://company.com"
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Widget Welcome Message</label>
                <textarea
                  rows={2}
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Widget Brand Color</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-10 h-9 rounded border border-slate-300 cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-600">{accentColor}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Creating Organization...' : 'Create Organization & Open Admin Console'}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
};
