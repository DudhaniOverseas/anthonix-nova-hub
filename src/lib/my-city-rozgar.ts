export const REGISTRATION_FEE = 100;

export type JobType = 'Part-Time' | 'Full-Time' | 'Internship';

export interface RozgarJob {
  id: string;
  title: string;
  business: string;
  area: string;
  shift: string;
  type: JobType;
  salary: number;
  active: boolean;
}

export interface RozgarApplication {
  id: string;
  name: string;
  mobile: string;
  jobId: string;
  jobTitle: string;
  appliedAt: string;
  paymentStatus: 'Pending' | 'Verified';
}

export const sampleRozgarJobs: RozgarJob[] = [
  {
    id: 'dumka-job-computer-operator',
    title: 'Computer Operator',
    business: 'New Horizon Computer Center',
    area: 'Dudhani',
    shift: '9:30 AM – 5:30 PM',
    type: 'Full-Time',
    salary: 14000,
    active: true,
  },
  {
    id: 'dumka-job-sales-assistant',
    title: 'Sales Assistant',
    business: 'City Mart',
    area: 'Tin Bazaar',
    shift: '10:00 AM – 8:00 PM',
    type: 'Full-Time',
    salary: 12000,
    active: true,
  },
  {
    id: 'dumka-job-home-tutor',
    title: 'Home Tutor',
    business: 'Dumka Learning Circle',
    area: 'Maharo',
    shift: '4:00 PM – 7:00 PM',
    type: 'Part-Time',
    salary: 8000,
    active: true,
  },
  {
    id: 'dumka-job-social-media-intern',
    title: 'Social Media Intern',
    business: 'AnthoniX Media',
    area: 'Tower Chowk',
    shift: '11:00 AM – 4:00 PM',
    type: 'Internship',
    salary: 7000,
    active: true,
  },
  {
    id: 'dumka-job-receptionist',
    title: 'Receptionist',
    business: 'Dumka Care Clinic',
    area: 'Tower Chowk',
    shift: '9:00 AM – 5:00 PM',
    type: 'Full-Time',
    salary: 13000,
    active: true,
  },
  {
    id: 'dumka-job-cafe-staff',
    title: 'Cafe Staff',
    business: 'Brew & Bites Cafe',
    area: 'Dudhani',
    shift: '1:00 PM – 9:00 PM',
    type: 'Part-Time',
    salary: 9000,
    active: true,
  },
];

export function calculateEstimatedRegistrationRevenue(applicationCount: number): number {
  return Math.max(0, applicationCount) * REGISTRATION_FEE;
}