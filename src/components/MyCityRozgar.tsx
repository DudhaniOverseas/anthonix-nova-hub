import { useMemo, useState, type Dispatch, type FormEvent, type FormEventHandler, type SetStateAction } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  Check,
  Clock3,
  Copy,
  IndianRupee,
  LogIn,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import {
  calculateEstimatedRegistrationRevenue,
  REGISTRATION_FEE,
  sampleRozgarJobs,
  type JobType,
  type RozgarApplication,
  type RozgarJob,
} from '@/lib/my-city-rozgar';

const JOBS_STORAGE_KEY = 'anthonix-my-city-rozgar-jobs-v1';
const APPLICATIONS_STORAGE_KEY = 'anthonix-my-city-rozgar-applications-v1';
const UPI_ID = 'anthonixmedia-2@okhdfcbank';
const JOB_FILTERS = ['All', 'Part-Time', 'Full-Time', 'Internship'] as const;
const JOB_TYPES: JobType[] = ['Part-Time', 'Full-Time', 'Internship'];

type JobFormValues = {
  business: string;
  title: string;
  type: JobType;
  salary: string;
  area: string;
  shift: string;
};

const EMPTY_JOB_FORM: JobFormValues = {
  business: '',
  title: '',
  type: 'Part-Time',
  salary: '',
  area: '',
  shift: '',
};

function readLocalArray<T>(key: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = window.localStorage.getItem(key);
    if (!stored) return fallback;
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function saveLocalArray<T>(key: string, value: T[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    toast.error('Browser storage is unavailable. Changes may not survive a refresh.');
  }
}

function createId(prefix: string) {
  const randomPart = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${randomPart}`;
}

function formatRupees(amount: number) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount);
}

function jobToForm(job: RozgarJob): JobFormValues {
  return {
    business: job.business,
    title: job.title,
    type: job.type,
    salary: String(job.salary),
    area: job.area,
    shift: job.shift,
  };
}

function createJob(values: JobFormValues): RozgarJob {
  return {
    id: createId('job'),
    business: values.business.trim(),
    title: values.title.trim(),
    type: values.type,
    salary: Number(values.salary),
    area: values.area.trim(),
    shift: values.shift.trim(),
    active: true,
  };
}

interface JobFormProps {
  idPrefix: string;
  values: JobFormValues;
  setValues: Dispatch<SetStateAction<JobFormValues>>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  submitLabel: string;
  onCancel?: () => void;
}

function JobForm({ idPrefix, values, setValues, onSubmit, submitLabel, onCancel }: JobFormProps) {
  const update = <Key extends keyof JobFormValues>(key: Key, value: JobFormValues[Key]) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-business`}>Business Name</Label>
        <Input id={`${idPrefix}-business`} required maxLength={100} value={values.business} onChange={(event) => update('business', event.target.value)} placeholder="Local business name" />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-title`}>Job Role</Label>
        <Input id={`${idPrefix}-title`} required maxLength={100} value={values.title} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Computer Operator" />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-type`}>Job Type</Label>
        <Select value={values.type} onValueChange={(value) => update('type', value as JobType)}>
          <SelectTrigger id={`${idPrefix}-type`} aria-label="Job Type"><SelectValue placeholder="Choose job type" /></SelectTrigger>
          <SelectContent>
            {JOB_TYPES.map((type) => <SelectItem key={type} value={type}>{type}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-salary`}>Monthly Salary (₹)</Label>
        <Input id={`${idPrefix}-salary`} required type="number" min="1" step="100" value={values.salary} onChange={(event) => update('salary', event.target.value)} placeholder="12000" />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-area`}>Area</Label>
        <Input id={`${idPrefix}-area`} required maxLength={100} value={values.area} onChange={(event) => update('area', event.target.value)} placeholder="e.g. Dudhani" />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-shift`}>Shift / Time</Label>
        <Input id={`${idPrefix}-shift`} required maxLength={100} value={values.shift} onChange={(event) => update('shift', event.target.value)} placeholder="e.g. 10:00 AM – 6:00 PM" />
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" variant="glow"><Plus size={16} />{submitLabel}</Button>
      </div>
    </form>
  );
}

const MyCityRozgar = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [jobs, setJobs] = useState<RozgarJob[]>(() => readLocalArray(JOBS_STORAGE_KEY, sampleRozgarJobs));
  const [applications, setApplications] = useState<RozgarApplication[]>(() => readLocalArray(APPLICATIONS_STORAGE_KEY, []));
  const [applyOpen, setApplyOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<RozgarJob | null>(null);
  const [studentName, setStudentName] = useState('');
  const [studentMobile, setStudentMobile] = useState('');
  const [receipt, setReceipt] = useState<RozgarApplication | null>(null);
  const [postForm, setPostForm] = useState<JobFormValues>(EMPTY_JOB_FORM);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [adminEditorOpen, setAdminEditorOpen] = useState(false);
  const [adminEditingJobId, setAdminEditingJobId] = useState<string | null>(null);
  const [adminJobForm, setAdminJobForm] = useState<JobFormValues>(EMPTY_JOB_FORM);

  const setUrlValue = (key: string, value: string) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });
  };

  const searchTerm = searchParams.get('rozgarSearch') ?? '';
  const rawFilter = searchParams.get('rozgarType') ?? 'All';
  const selectedFilter = JOB_FILTERS.includes(rawFilter as (typeof JOB_FILTERS)[number]) ? rawFilter : 'All';
  const rawView = searchParams.get('rozgarView') ?? 'browse';
  const publicView = rawView === 'post' ? 'post' : 'browse';
  const rawAdminView = searchParams.get('rozgarAdminView') ?? 'overview';
  const adminView = ['overview', 'jobs', 'applicants'].includes(rawAdminView) ? rawAdminView : 'overview';

  const visibleJobs = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    return jobs.filter((job) => {
      if (!job.active) return false;
      if (selectedFilter !== 'All' && job.type !== selectedFilter) return false;
      if (!normalizedSearch) return true;
      return [job.title, job.business, job.area].some((value) => value.toLowerCase().includes(normalizedSearch));
    });
  }, [jobs, searchTerm, selectedFilter]);

  const activeJobCount = jobs.filter((job) => job.active).length;

  const updateJobs = (updater: (current: RozgarJob[]) => RozgarJob[]) => {
    setJobs((current) => updater(current));
  };

  const openApplication = (job: RozgarJob) => {
    setSelectedJob(job);
    setReceipt(null);
    setStudentName('');
    setStudentMobile('');
    setApplyOpen(true);
  };

  const submitApplication = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedJob) return;
    const application: RozgarApplication = {
      id: createId('application'),
      name: studentName.trim(),
      mobile: studentMobile.trim(),
      jobId: selectedJob.id,
      jobTitle: selectedJob.title,
      appliedAt: new Date().toISOString(),
      paymentStatus: 'Pending',
    };
    setApplications((current) => [application, ...current]);
    setReceipt(application);
  };

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      toast.success('UPI ID copied');
    } catch {
      toast.error('Could not copy the UPI ID. Please copy it manually.');
    }
  };

  const submitPublicJob = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const newJob = createJob(postForm);
    setJobs((current) => [newJob, ...current]);
    setPostForm(EMPTY_JOB_FORM);
    setUrlValue('rozgarSearch', '');
    setUrlValue('rozgarType', '');
    setUrlValue('rozgarView', '');
    toast.success('Job added to this browser’s listings.');
  };

  const submitAdminPin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Demo-only PIN. Change this value before any public/production use; client-side PINs are not secure authentication.
    const ADMIN_DEMO_PIN = '1234';
    if (adminPin === ADMIN_DEMO_PIN) {
      setAdminUnlocked(true);
      setPinError('');
      setAdminPin('');
    } else {
      setPinError('That PIN did not match. Try again.');
    }
  };

  const startAdminJobEditor = (job?: RozgarJob) => {
    setAdminEditingJobId(job?.id ?? null);
    setAdminJobForm(job ? jobToForm(job) : EMPTY_JOB_FORM);
    setAdminEditorOpen(true);
  };

  const submitAdminJob = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (adminEditingJobId) {
      const nextValues = adminJobForm;
      updateJobs((current) => current.map((job) => job.id === adminEditingJobId ? {
        ...job,
        business: nextValues.business.trim(),
        title: nextValues.title.trim(),
        type: nextValues.type,
        salary: Number(nextValues.salary),
        area: nextValues.area.trim(),
        shift: nextValues.shift.trim(),
      } : job));
    } else {
      setJobs((current) => [createJob(adminJobForm), ...current]);
    }
    setAdminEditorOpen(false);
    setAdminEditingJobId(null);
    setAdminJobForm(EMPTY_JOB_FORM);
    toast.success(adminEditingJobId ? 'Job updated' : 'Job added');
  };

  return (
    <section id="my-city-rozgar" aria-labelledby="my-city-rozgar-title" className="mt-24 border-t border-border/70 pt-16">
      <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-card/40 p-5 shadow-[0_8px_40px_-24px_hsl(var(--primary)/0.28)] sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative z-10">
          <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-primary">
                <IndianRupee size={14} /> ₹100 One-Time Student Registration
              </span>
              <h2 id="my-city-rozgar-title" className="font-display text-3xl font-bold leading-tight sm:text-4xl">
                My City Rozgar – Dumka Local Jobs
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                Connecting local youth and students with verified part-time, full-time, and internship jobs.
              </p>
            </div>
            <Button
              variant="glass"
              size="sm"
              className="w-fit shrink-0"
              onClick={() => setAdminOpen(true)}
            >
              <LogIn size={15} /> Admin Login
            </Button>
          </div>

          <Tabs value={publicView} onValueChange={(value) => setUrlValue('rozgarView', value === 'browse' ? '' : value)}>
            <TabsList className="grid h-auto w-full max-w-sm grid-cols-2 rounded-xl">
              <TabsTrigger value="browse" className="min-h-10">Find a Job</TabsTrigger>
              <TabsTrigger value="post" className="min-h-10">Post a Job</TabsTrigger>
            </TabsList>

            <TabsContent value="browse" className="mt-6">
              <div className="mb-6 rounded-2xl border border-border/70 bg-background/50 p-4 sm:p-5">
                <Label htmlFor="rozgar-search" className="mb-2 block">Search jobs by role, business, or area</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={17} />
                  <Input
                    id="rozgar-search"
                    value={searchTerm}
                    onChange={(event) => setUrlValue('rozgarSearch', event.target.value)}
                    placeholder="Try Computer Operator, Maharo, Dudhani…"
                    className="pl-10"
                  />
                </div>
                <div className="mt-4 flex flex-wrap gap-2" aria-label="Filter jobs by type">
                  {JOB_FILTERS.map((filter) => (
                    <Button
                      key={filter}
                      type="button"
                      size="sm"
                      variant={selectedFilter === filter ? 'outline-glow' : 'glass'}
                      aria-pressed={selectedFilter === filter}
                      onClick={() => setUrlValue('rozgarType', filter === 'All' ? '' : filter)}
                    >
                      {filter}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                <p>{visibleJobs.length} {visibleJobs.length === 1 ? 'opening' : 'openings'} found</p>
                <p className="inline-flex items-center gap-1.5"><ShieldCheck size={15} className="text-primary" /> Sample listings for Dumka</p>
              </div>

              {visibleJobs.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {visibleJobs.map((job) => (
                    <article key={job.id} className="glass-card-hover flex h-full flex-col p-5">
                      <div className="mb-4 flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="icon-container h-11 w-11 shrink-0 rounded-xl"><Briefcase size={21} /></span>
                          <div className="min-w-0 pt-0.5">
                            <h3 className="font-display text-lg font-semibold leading-snug">{job.title}</h3>
                            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><Building2 size={14} className="shrink-0" />{job.business}</p>
                          </div>
                        </div>
                      </div>
                      <div className="mb-5 flex flex-wrap gap-2">
                        <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{job.type}</span>
                        <span className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-xs text-muted-foreground">Monthly</span>
                      </div>
                      <div className="mb-5 grid gap-2.5 text-sm text-muted-foreground">
                        <p className="flex items-center gap-2"><MapPin size={15} className="shrink-0 text-primary" />{job.area}, Dumka</p>
                        <p className="flex items-center gap-2"><Clock3 size={15} className="shrink-0 text-primary" />{job.shift}</p>
                      </div>
                      <div className="mt-auto flex items-end justify-between gap-3 border-t border-border/70 pt-4">
                        <div>
                          <p className="text-xs text-muted-foreground">Monthly Salary</p>
                          <p className="mt-1 text-lg font-bold text-foreground">₹{formatRupees(job.salary)}<span className="ml-1 text-xs font-normal text-muted-foreground">/ month</span></p>
                        </div>
                        <Button size="sm" variant="glow" onClick={() => openApplication(job)}>Apply Now</Button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-border bg-background/40 px-5 py-12 text-center">
                  <Briefcase className="mx-auto mb-3 text-muted-foreground" size={24} />
                  <p className="font-medium">No matching jobs found</p>
                  <p className="mt-1 text-sm text-muted-foreground">Try another role, business name, or Dumka area.</p>
                </div>
              )}
              <p className="mt-5 text-xs leading-5 text-muted-foreground">These sample openings are demo listings. Confirm the role, employer, and terms directly before making any payment.</p>
            </TabsContent>

            <TabsContent value="post" className="mt-6">
              <div className="rounded-2xl border border-border/70 bg-background/50 p-4 sm:p-6">
                <div className="mb-5">
                  <h3 className="font-display text-xl font-semibold">Reach local candidates</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Add an opening to the live listings on this browser.</p>
                </div>
                <JobForm idPrefix="public-job" values={postForm} setValues={setPostForm} onSubmit={submitPublicJob} submitLabel="Add Job Listing" />
                <p className="mt-4 text-xs leading-5 text-muted-foreground">Demo listings are saved only in this browser and are not reviewed or shared with other visitors.</p>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <Dialog open={applyOpen} onOpenChange={(open) => { setApplyOpen(open); if (!open) { setSelectedJob(null); setReceipt(null); } }}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{receipt ? 'Application Receipt' : `Apply for ${selectedJob?.title ?? 'this job'}`}</DialogTitle>
            <DialogDescription>{receipt ? 'Your application has been saved in this browser.' : 'Enter your contact details so the employer can reach you.'}</DialogDescription>
          </DialogHeader>
          {receipt ? (
            <div className="space-y-5">
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                <p className="flex items-center gap-2 font-semibold text-primary"><Check size={18} /> Application received</p>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Job</dt><dd className="text-right font-medium">{receipt.jobTitle}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Student</dt><dd className="text-right font-medium">{receipt.name}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Receipt ID</dt><dd className="max-w-[65%] break-all text-right font-medium">{receipt.id}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Payment status</dt><dd className="font-medium text-muted-foreground">Pending</dd></div>
                </dl>
              </div>
              <p className="text-sm leading-6 text-muted-foreground">To complete registration, pay ₹{REGISTRATION_FEE} to <span className="font-medium text-foreground">{UPI_ID}</span>. Payment is not collected or verified by this demo.</p>
              <Button className="w-full" variant="glow" onClick={() => setApplyOpen(false)}>Done</Button>
            </div>
          ) : selectedJob ? (
            <form onSubmit={submitApplication} className="space-y-4">
              <div className="rounded-xl border border-border bg-secondary/50 px-4 py-3">
                <p className="text-xs text-muted-foreground">Selected opening</p>
                <p className="mt-1 font-semibold">{selectedJob.title}</p>
                <p className="text-sm text-muted-foreground">{selectedJob.business} · {selectedJob.area}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="student-name">Student Name</Label>
                <Input id="student-name" autoComplete="name" required maxLength={100} value={studentName} onChange={(event) => setStudentName(event.target.value)} placeholder="Your full name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="student-mobile">WhatsApp / Mobile Number</Label>
                <Input id="student-mobile" type="tel" autoComplete="tel" inputMode="tel" required minLength={10} maxLength={18} pattern="[0-9+() -]{10,18}" value={studentMobile} onChange={(event) => setStudentMobile(event.target.value)} placeholder="+91 98765 43210" />
              </div>
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                <p className="text-sm font-semibold">Registration Fee: ₹100</p>
                <p className="mt-1 break-all text-sm text-muted-foreground">UPI ID: {UPI_ID}</p>
                <Button type="button" variant="outline-glow" size="sm" className="mt-3" onClick={copyUpiId}><Copy size={14} /> Copy UPI</Button>
                <p className="mt-3 text-xs leading-5 text-muted-foreground">Applications are marked Pending until an admin verifies payment. This demo does not process UPI payments.</p>
              </div>
              <Button type="submit" variant="glow" className="w-full">Submit Application</Button>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={adminOpen} onOpenChange={(open) => { setAdminOpen(open); if (!open) { setAdminEditorOpen(false); } }}>
        <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] overflow-y-auto p-4 sm:max-w-5xl sm:p-6">
          <DialogHeader>
            <DialogTitle>My City Rozgar Admin Panel</DialogTitle>
            <DialogDescription>Demo data is stored in this browser only. The PIN is a demo gate, not secure production authentication.</DialogDescription>
          </DialogHeader>
          {!adminUnlocked ? (
            <form onSubmit={submitAdminPin} className="mx-auto w-full max-w-sm space-y-4 py-3">
              <div className="space-y-2">
                <Label htmlFor="rozgar-admin-pin">Admin PIN</Label>
                <Input id="rozgar-admin-pin" type="password" inputMode="numeric" autoComplete="off" required value={adminPin} onChange={(event) => { setAdminPin(event.target.value); setPinError(''); }} placeholder="Enter demo PIN" />
              </div>
              {pinError && <p role="alert" className="text-sm text-destructive">{pinError}</p>}
              <p className="text-xs leading-5 text-muted-foreground">Demo PIN: 1234. Change the code constant before public use.</p>
              <Button type="submit" className="w-full" variant="glow">Open Admin Panel</Button>
            </form>
          ) : (
            <Tabs value={adminView} onValueChange={(value) => setUrlValue('rozgarAdminView', value === 'overview' ? '' : value)}>
              <TabsList className="grid h-auto w-full grid-cols-3 rounded-xl">
                <TabsTrigger value="overview" className="min-h-10 px-2 text-xs sm:text-sm">Overview</TabsTrigger>
                <TabsTrigger value="jobs" className="min-h-10 px-2 text-xs sm:text-sm">Manage Jobs</TabsTrigger>
                <TabsTrigger value="applicants" className="min-h-10 px-2 text-xs sm:text-sm">Applicants</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="mt-5">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="glass-card p-4 sm:p-5">
                    <p className="flex items-center gap-2 text-sm text-muted-foreground"><Briefcase size={16} className="text-primary" />Active Jobs</p>
                    <p className="mt-3 text-3xl font-bold">{activeJobCount}</p>
                  </div>
                  <div className="glass-card p-4 sm:p-5">
                    <p className="flex items-center gap-2 text-sm text-muted-foreground"><Users size={16} className="text-primary" />Student Applications</p>
                    <p className="mt-3 text-3xl font-bold">{applications.length}</p>
                  </div>
                  <div className="glass-card p-4 sm:p-5">
                    <p className="flex items-center gap-2 text-sm text-muted-foreground"><IndianRupee size={16} className="text-primary" />Estimated Registration Revenue</p>
                    <p className="mt-3 text-3xl font-bold">₹{formatRupees(calculateEstimatedRegistrationRevenue(applications.length))}</p>
                  </div>
                </div>
                <p className="mt-4 text-xs leading-5 text-muted-foreground">Estimate uses submitted applications × ₹100. It is not confirmed or collected payment revenue.</p>
              </TabsContent>

              <TabsContent value="jobs" className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold">Manage Jobs</h3>
                    <p className="text-sm text-muted-foreground">Edits appear in public listings on this browser.</p>
                  </div>
                  {!adminEditorOpen && <Button size="sm" variant="glow" onClick={() => startAdminJobEditor()}><Plus size={15} /> Add Job</Button>}
                </div>

                {adminEditorOpen && (
                  <div className="rounded-xl border border-primary/20 bg-background/50 p-4">
                    <h4 className="mb-4 font-semibold">{adminEditingJobId ? 'Edit Job' : 'Add Job'}</h4>
                    <JobForm
                      idPrefix="admin-job"
                      values={adminJobForm}
                      setValues={setAdminJobForm}
                      onSubmit={submitAdminJob}
                      submitLabel={adminEditingJobId ? 'Save Changes' : 'Add Job'}
                      onCancel={() => { setAdminEditorOpen(false); setAdminEditingJobId(null); }}
                    />
                  </div>
                )}

                <div className="space-y-3">
                  {jobs.map((job) => (
                    <article key={job.id} className="rounded-xl border border-border bg-background/50 p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-semibold">{job.title}</h4>
                            <span className={`rounded-full border px-2 py-0.5 text-xs ${job.active ? 'border-primary/20 bg-primary/10 text-primary' : 'border-border bg-secondary text-muted-foreground'}`}>{job.active ? 'Active' : 'Paused'}</span>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">{job.business} · {job.area} · {job.type} · ₹{formatRupees(job.salary)} / month</p>
                          <p className="mt-1 text-xs text-muted-foreground">{job.shift}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" onClick={() => startAdminJobEditor(job)}><Pencil size={14} /> Edit</Button>
                          <Button size="sm" variant="secondary" onClick={() => updateJobs((current) => current.map((item) => item.id === job.id ? { ...item, active: !item.active } : item))}>{job.active ? 'Pause' : 'Activate'}</Button>
                          <Button size="sm" variant="ghost" onClick={() => updateJobs((current) => current.filter((item) => item.id !== job.id))} aria-label={`Delete ${job.title}`}><Trash2 size={15} className="text-destructive" /> Delete</Button>
                        </div>
                      </div>
                    </article>
                  ))}
                  {jobs.length === 0 && <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No jobs yet. Add a listing to get started.</p>}
                </div>
              </TabsContent>

              <TabsContent value="applicants" className="mt-5">
                <div className="mb-4">
                  <h3 className="font-display text-lg font-semibold">Manage Applicants / Users</h3>
                  <p className="text-sm text-muted-foreground">Verify payment status or remove an application record.</p>
                </div>
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full min-w-[760px] text-left text-sm" aria-label="Student applications">
                    <thead className="bg-secondary/70 text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-3 py-3">Student</th>
                        <th scope="col" className="px-3 py-3">Mobile / WhatsApp</th>
                        <th scope="col" className="px-3 py-3">Job Applied For</th>
                        <th scope="col" className="px-3 py-3">Date</th>
                        <th scope="col" className="px-3 py-3">Payment</th>
                        <th scope="col" className="px-3 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {applications.map((application) => (
                        <tr key={application.id} className="bg-background/50 align-top">
                          <td className="px-3 py-3 font-medium">{application.name}</td>
                          <td className="px-3 py-3">{application.mobile}</td>
                          <td className="px-3 py-3">{application.jobTitle}</td>
                          <td className="px-3 py-3">{new Date(application.appliedAt).toLocaleDateString('en-IN')}</td>
                          <td className="px-3 py-3">
                            <Button
                              size="sm"
                              variant={application.paymentStatus === 'Verified' ? 'outline-glow' : 'outline'}
                              aria-label={`Mark ${application.name} payment ${application.paymentStatus === 'Verified' ? 'Pending' : 'Verified'}`}
                              onClick={() => setApplications((current) => current.map((item) => item.id === application.id ? { ...item, paymentStatus: item.paymentStatus === 'Verified' ? 'Pending' : 'Verified' } : item))}
                            >
                              {application.paymentStatus}
                            </Button>
                          </td>
                          <td className="px-3 py-3">
                            <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Delete application from ${application.name}`} onClick={() => setApplications((current) => current.filter((item) => item.id !== application.id))}>
                              <Trash2 size={15} className="text-destructive" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                      {applications.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No student applications yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default MyCityRozgar;