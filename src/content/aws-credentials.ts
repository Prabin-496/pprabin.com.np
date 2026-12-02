/**
 * Verified AWS credentials — shown above the course catalogue.
 *
 * Badge images are cached under `public/aws-badges/` so the portfolio does not
 * depend on Credly CDN availability at render time. Verification always goes
 * to Credly / Skill Builder, which are the source of truth.
 */

export type AwsCredential = {
  id: string;
  title: string;
  issuer: string;
  kind: 'certification' | 'training';
  completed: string;
  expires?: string;
  /** Local badge image used for the in-page preview. */
  badge: string;
  /** Deep link to the individual Credly badge (or local certificate file). */
  verifyUrl: string;
  description?: string;
};

export const awsProfileLinks = {
  skillBuilder: 'https://skillsprofile.skillbuilder.aws/user/prabin/certification-badges',
  credly: 'https://www.credly.com/users/prabin-parajuli.d783373d',
} as const;

export const awsCredentials: AwsCredential[] = [
  {
    id: 'clf',
    title: 'AWS Certified Cloud Practitioner',
    issuer: 'Amazon Web Services Training and Certification',
    kind: 'certification',
    completed: 'November 2026',
    expires: 'November 2029',
    badge: '/aws-badges/aws-certified-cloud-practitioner.png',
    verifyUrl: 'https://www.credly.com/badges/71d33313-37f2-4ee5-aead-2e6afb75a6fb',
    description:
      'Foundational AWS cloud fluency — core services, pricing, security, and architecture concepts.',
  },
  {
    id: 'aif',
    title: 'AWS Certified AI Practitioner',
    issuer: 'Amazon Web Services Training and Certification',
    kind: 'certification',
    completed: 'September 2026',
    expires: 'September 2029',
    badge: '/aws-badges/aws-certified-ai-practitioner.png',
    verifyUrl: 'https://www.credly.com/badges/98bd4c5e-cf46-46cc-94fc-f7d2ca6121f0',
    description:
      'AI, ML, and generative AI concepts on AWS — use cases, responsible AI, and service selection.',
  },
  {
    id: 'academy-cf',
    title: 'AWS Academy Graduate — Cloud Foundations',
    issuer: 'AWS Academy',
    kind: 'training',
    completed: 'January 2024',
    badge: '/certificates/aws-academy-cloud-foundations-badge.png',
    verifyUrl: '/certificates/aws-academy-cloud-foundations-certificate.pdf',
    description: 'AWS Academy Cloud Foundations training badge.',
  },
];
