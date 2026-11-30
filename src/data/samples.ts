import type { SampleDocument } from "../types/vault";

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: "freelance-contract",
    label: "Freelance Web Dev Contract",
    shortTag: "3 Trap Clauses",
    category: "Freelance Contract",
    description: "Net-90 payment, blanket pre-existing IP grab, and unlimited personal liability.",
    content: `INDEPENDENT CONTRACTOR SOFTWARE DEVELOPMENT AGREEMENT

Effective Date: November 15, 2026
Client: Apex Digital Holdings LLC, 410 Market Street, Suite 900, San Francisco, CA 94105
Contractor: Maya Santoso
Email: maya.santoso@protonmail.example
Phone: +62 812-3456-7890
Bank Account for Wire Transfers: ID89 0014 8821 9043 1120

1. SCOPE & COMPENSATION
Maya Santoso ("Contractor") agrees to design and deliver the full-stack customer portal for Apex Digital Holdings LLC ("Client") for a fixed project fee of $14,500 USD. Client shall remit payment within ninety (90) calendar days following Client's sole, subjective written acceptance of the final deliverables ("Net-90"). No late payment interest, milestone deposits, or kill-fee shall apply under any circumstances.

2. INTELLECTUAL PROPERTY ASSIGNMENT
Contractor hereby irrevocably assigns to Apex Digital Holdings LLC all worldwide right, title, and interest in and to all deliverables, source code, libraries, frameworks, utilities, and methodologies created during, prior to, or outside of this Agreement that are referenced in or related to the Services—including Contractor's pre-existing personal open-source tools and boilerplate repositories.

3. UNLIMITED INDEMNIFICATION & PERSONAL LIABILITY
Contractor shall personally indemnify, defend, and hold harmless Client and its affiliates from and against any and all claims, third-party lawsuits, indirect or consequential damages, lost profits, and attorney's fees arising out of or relating to the software, with NO monetary cap on Contractor's personal liability.

4. TERMINATION
Client may terminate this Agreement immediately without cause upon 24 hours' email notice and owes zero compensation for partially completed milestones.`,
  },
  {
    id: "job-offer",
    label: "Senior Engineer Job Offer",
    shortTag: "Non-Compete & Clawback",
    category: "Job Offer",
    description: "24-month full sign-on clawback, 1-year equity cliff, and 18-month industry non-compete.",
    content: `CONFIDENTIAL OFFER OF EMPLOYMENT

Date: November 22, 2026
To: Daniel Park
Home Address: 742 Evergreen Terrace, Austin, TX 78701
Taxpayer Identification / SSN: 123-45-6789
Personal Email: daniel.park.dev@fastmail.example
Employer: Stratos Cloud Systems Inc.

Dear Daniel Park,

We are pleased to offer you the full-time position of Senior Software Engineer at Stratos Cloud Systems Inc., starting January 11, 2027.

1. COMPENSATION & SIGN-ON CLAWBACK
- Base Salary: $165,000 per year, payable bi-weekly.
- Sign-On Bonus: $15,000 paid on your first paycheck. If your employment terminates for any reason—including voluntary resignation or termination without cause—within twenty-four (24) months of your start date, you must repay 100% of the gross $15,000 bonus (prior to tax withholding) within 10 business days.

2. EQUITY GRANT
You will be recommended for 40,000 stock options subject to a 4-year vesting schedule with a strict 12-month cliff (0% vested prior to month 12) and a 30-day post-termination exercise window.

3. POST-EMPLOYMENT NON-COMPETE & INVENTIONS
For eighteen (18) months following separation from Stratos Cloud Systems Inc. for any reason, you agree not to accept employment with, advise, or build software for any company anywhere in North America or Europe that offers cloud infrastructure, developer tools, or AI-enabled SaaS products. In addition, all side projects conceived on personal time during employment are assigned to the Company.`,
  },
  {
    id: "medical-denial",
    label: "Insurance Claim Denial Letter",
    shortTag: "14-Day Appeal Trap",
    category: "Medical Notice",
    description: "Sensitive patient identifiers, denied hospital bill, and hidden 14-day appeal window.",
    content: `EXPLANATION OF BENEFITS & ADVERSE CLAIM DETERMINATION

Notice Date: November 24, 2026
Insurer: Meridian Health Assurance Corp.
Patient Name: Rina Kusuma
Date of Birth: 1994-08-17
Policy / Member ID: POL-994827110
Patient Address: Jl. Kemang Raya No. 48, Jakarta Selatan 12730
Contact Phone: +62 811-9042-3318
Treating Facility: Harborview Medical Center

CLAIM SUMMARY
- Claim Reference: CLM-2026-88412091
- Service Date: November 4, 2026
- Procedure: Emergency Orthopedic MRI & Specialist Consultation
- Total Billed Amount: $4,820.00
- Plan Paid: $0.00
- Patient Responsibility: $4,820.00

REASON FOR DENIAL
Code E-412: Lack of Pre-Authorization. Although treatment occurred at Harborview Medical Center following an acute injury, Meridian Health Assurance Corp. has classified the MRI as "elective diagnostic imaging" and denied 100% of the $4,820.00 claim.

MANDATORY APPEAL DEADLINE (IMPORTANT NOTICE)
To preserve any right to internal review or external arbitration, your treating physician's letter of medical necessity and itemized CPT records MUST be received via certified mail within fourteen (14) calendar days of the Notice Date printed above (no later than December 8, 2026). Failure to submit complete documentation within 14 days permanently waives all appeal rights and transfers the balance to third-party collections.`,
  },
];
